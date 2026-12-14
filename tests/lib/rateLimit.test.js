// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* createRateLimiter and callerKey (src/lib/rateLimit.js): the limits that
   stand between a stranger and Mina's paid Gemini quota.

   caller(key, now)  one caller's own limits:
     perCaller     calls inside the last windowMs (sliding; refused calls count)
     perCallerDay  calls that passed the window check, per day window
   shared(now)       everyone's limits, charged only for calls sent on:
     perDay        accepted calls per day window
     overall       accepted calls inside the last windowMs (sliding)

   The day window is one fixed 24 h window for both: it starts at the first
   call (to either function) after the previous one ended.

   Most tests go through limited(key, now), which composes the two the way
   api/chat.js does: caller first, then shared only if the caller passed.
   The direct tests further down pin what each one does on its own.

   Every test passes `now` itself, so no fake timers are needed. Each test
   builds its own limiter with generous values for the limits it is not
   about, so exactly one limit is in play.

   Two things only bound memory and never change an answer: a caller's
   stored hits are capped, and callers whose hits have all aged out are
   forgotten at the once-a-window sweep. No answer can show either, so the
   "memory" tests watch Map's own set and delete. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { callerKey, createRateLimiter } from '../../src/lib/rateLimit.js'

const SECOND = 1_000
const MINUTE = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

// An hour ahead of the real clock, so a limiter that starts its sweep clock
// at Date.now() is already due a sweep on its first call.
const T = Date.now() + HOUR

const GENEROUS = { windowMs: MINUTE, perCaller: 1000, perCallerDay: 1000, overall: 1000, perDay: 1000 }

/* The two checks on their own. */
const limits = (overrides) => createRateLimiter({ ...GENEROUS, ...overrides })

/* The two composed as the handler runs them: true = refuse. */
const limiter = (overrides) => {
  const { caller, shared } = limits(overrides)
  return (key, now) => caller(key, now) || shared(now)
}

/* Calls limited() once per [key, now] pair, in order, and returns the answers. */
const run = (limited, calls) => calls.map(([key, now]) => limited(key, now))

describe('createRateLimiter — per caller', () => {
  // Catches an off-by-one in the per-caller count (>= for >, or the current
  // call not being counted).
  it('allows perCaller calls from one caller inside the window and refuses the next', () => {
    const limited = limiter({ perCaller: 3 })

    const answers = run(limited, [['a', T], ['a', T + 1], ['a', T + 2], ['a', T + 3]])

    expect(answers).toEqual([false, false, false, true])
  })

  // Catches hits being kept in one shared list instead of per key.
  it('does not block a second caller because the first is over the limit', () => {
    const limited = limiter({ perCaller: 1 })

    const answers = run(limited, [['a', T], ['a', T], ['b', T]])

    expect(answers).toEqual([false, true, false])
  })

  // Catches <= for < in the window test: a hit exactly windowMs old is out.
  // Other callers (z, y) place the sweeps at T - 50 s and T + 10 s, so no
  // sweep runs at T + 60 s and only the window test can decide the last call.
  it('counts a hit until exactly windowMs has passed', () => {
    const sweepsAway = (last) => [
      ['z', T - 50 * SECOND],
      ['a', T],
      ['y', T + 10 * SECOND],
      ['a', last],
    ]

    const justInside = run(limiter({ perCaller: 1 }), sweepsAway(T + MINUTE - 1))
    const justOutside = run(limiter({ perCaller: 1 }), sweepsAway(T + MINUTE))

    expect(justInside.at(-1)).toBe(true)
    expect(justOutside.at(-1)).toBe(false)
  })

  // Catches recording only accepted calls: a caller who keeps hammering
  // would then be let back in as soon as the first accepted hits age out.
  it('counts refused calls too, so a caller who keeps calling stays blocked', () => {
    const limited = limiter({ perCaller: 2 })

    // At T + 70 s the two accepted hits (T) have aged out; the refused ones
    // at T + 20 s and T + 40 s have not, and with this call make 3 > 2.
    const answers = run(limited, [
      ['a', T],
      ['a', T],
      ['a', T + 20 * SECOND],
      ['a', T + 40 * SECOND],
      ['a', T + 70 * SECOND],
    ])

    expect(answers).toEqual([false, false, true, true, true])
  })

  // Catches a sweep that clears every caller, or one that forgets a caller
  // when SOME (not all) of their hits have aged out.
  it('keeps blocking a caller across a sweep while their recent hits are over the limit', () => {
    const limited = limiter({ perCaller: 8 })
    const calls = [['a', T]]
    for (let i = 0; i < 8; i++) calls.push(['a', T + 55 * SECOND])
    // Over a window after T, so a sweep is due. The T hit has aged out; the
    // eight at T + 55 s have not, and with this call make 9 > 8.
    calls.push(['a', T + 61 * SECOND])

    const answers = run(limited, calls)

    expect(answers.at(-2)).toBe(true)
    expect(answers.at(-1)).toBe(true)
  })

  // Catches a sweep whose age test is turned around, forgetting callers whose
  // hits are all RECENT: someone who went over the limit just before a sweep
  // would be let straight back in by it.
  it('keeps blocking a caller whose hits are all recent when a sweep runs', () => {
    const limited = limiter({ perCaller: 2 })

    const answers = run(limited, [
      ['z', T], // starts the sweep clock
      ['a', T + 50 * SECOND],
      ['a', T + 50 * SECOND],
      ['a', T + 50 * SECOND], // third: refused
      ['a', T + 61 * SECOND], // a sweep is due; a's hits are 11 s old
    ])

    expect(answers).toEqual([false, false, false, true, true])
  })

  // Catches the per-caller check moving after the shared caps: a call the
  // overall cap refuses would then never be recorded against its caller,
  // who could queue up calls while the site is busy and fire them all later.
  it('counts a call refused by the overall cap toward its caller', () => {
    const limited = limiter({ perCaller: 2, overall: 1 })

    const answers = run(limited, [
      ['z', T], // fills the overall window
      ['a', T + 30 * SECOND], // refused: overall
      ['a', T + 30 * SECOND], // refused: overall
      ['a', T + 61 * SECOND], // overall is free, but a has 2 recent hits plus this one
    ])

    expect(answers).toEqual([false, true, true, true])
  })

  it('counts a call refused by the daily cap toward its caller', () => {
    const limited = limiter({ perCaller: 2, perDay: 1 })
    const lateDayOne = T + DAY - 10 * SECOND

    const answers = run(limited, [
      ['z', T], // uses up the day
      ['a', lateDayOne], // refused: day
      ['a', lateDayOne], // refused: day
      ['a', T + DAY], // a new day, but a has 2 recent hits plus this one
    ])

    expect(answers).toEqual([false, true, true, true])
  })

  // Catches a default of 0 or undefined for `now`.
  it('uses the current time when no time is given', () => {
    const limited = limiter({ perCaller: 1 })

    const old = limited('a', Date.now() - MINUTE - 5 * SECOND)
    const first = limited('a')
    const second = limited('a')

    expect([old, first, second]).toEqual([false, false, true])
  })
})

describe('createRateLimiter — overall', () => {
  // Catches the overall cap missing, or counted per caller.
  it('refuses a call from a brand-new caller once `overall` calls are inside the window', () => {
    const limited = limiter({ overall: 3 })

    const answers = run(limited, [['a', T], ['b', T], ['c', T], ['d', T]])

    expect(answers).toEqual([false, false, false, true])
  })

  // Catches <= for < in the overall window test.
  it('counts an accepted call until exactly windowMs has passed', () => {
    const justInside = run(limiter({ overall: 1 }), [['a', T], ['b', T + MINUTE - 1]])
    const justOutside = run(limiter({ overall: 1 }), [['a', T], ['b', T + MINUTE]])

    expect(justInside).toEqual([false, true])
    expect(justOutside).toEqual([false, false])
  })

  // Catches a fixed window: one starting at T would have reset at T + 60 s
  // and let the call at T + 80 s through.
  it('slides: a call is refused while `overall` accepted calls are inside the last windowMs', () => {
    const limited = limiter({ overall: 2 })

    const answers = run(limited, [
      ['a', T],
      ['b', T + 50 * SECOND],
      ['c', T + 70 * SECOND], // T has aged out: 50 s and this one
      ['d', T + 80 * SECOND], // 50 s and 70 s are both inside
    ])

    expect(answers).toEqual([false, false, false, true])
  })

  // Catches refused calls being counted, which would let a flood keep the
  // whole site locked out long after it stopped being served.
  it('does not count calls it refused itself', () => {
    const limited = limiter({ overall: 2 })

    const answers = run(limited, [
      ['a', T],
      ['b', T],
      ['c', T + 30 * SECOND], // refused; must not count
      ['d', T + MINUTE],
      ['e', T + MINUTE], // with c counted this would be the third
    ])

    expect(answers).toEqual([false, false, true, false, false])
  })

  // Catches one abusive caller eating the shared budget with calls that
  // were refused anyway.
  it('does not count calls refused by the per-caller limit', () => {
    const limited = limiter({ perCaller: 1, overall: 2 })

    const answers = run(limited, [['a', T], ['a', T], ['a', T], ['b', T], ['c', T]])

    expect(answers).toEqual([false, true, true, false, true])
  })

  // Catches day-refused calls being counted toward the overall window: the
  // three refused at the end of day one would then block the first calls of
  // day two.
  it('does not count calls refused by the daily cap', () => {
    const limited = limiter({ perDay: 3, overall: 3 })
    const lateDayOne = T + DAY - 30 * SECOND

    const answers = run(limited, [
      ['a', T],
      ['b', T],
      ['c', T],
      ['d', lateDayOne],
      ['e', lateDayOne],
      ['f', lateDayOne],
      ['g', T + DAY],
      ['h', T + DAY],
      ['i', T + DAY],
    ])

    expect(answers).toEqual([false, false, false, true, true, true, false, false, false])
  })
})

describe('createRateLimiter — per day', () => {
  // Catches the daily cap missing, an off-by-one in it, or a window that is
  // shorter or longer than 24 h.
  it('refuses calls once perDay have been accepted, until 24 h after the first', () => {
    const limited = limiter({ perDay: 3 })

    const answers = run(limited, [
      ['a', T],
      ['b', T + HOUR],
      ['c', T + 2 * HOUR],
      ['d', T + 3 * HOUR],
      ['e', T + DAY - 1],
      ['f', T + DAY],
    ])

    expect(answers).toEqual([false, false, false, true, true, false])
  })

  // Catches windows on a fixed 24 h clock from the first call ever: those
  // would restart at T + 48 h. The contract restarts the window at the first
  // call after the previous one ended (T + 30 h), so it runs to T + 54 h.
  it('starts the next 24 h window at the first call after the previous window ended', () => {
    const limited = limiter({ perDay: 1 })

    const answers = run(limited, [
      ['a', T],
      ['b', T + 30 * HOUR],
      ['c', T + 48 * HOUR],
      ['d', T + 54 * HOUR],
    ])

    expect(answers).toEqual([false, false, true, false])
  })

  // Catches the overall cap being checked before the day rolls over. The
  // first call after a day ends starts the next one even when the overall
  // cap refuses it (c, at T + 24 h), so that day ends at T + 48 h. Checked
  // the other way round, the day would only start at d and f would be
  // refused.
  it('starts the next 24 h window at the first call after the old one ended, even one the overall cap refuses', () => {
    const limited = limiter({ perDay: 2, overall: 1 })

    const answers = run(limited, [
      ['a', T],
      ['b', T + DAY - 30 * SECOND], // second of day one
      ['c', T + DAY], // day two starts here; refused: b is 30 s old
      ['d', T + DAY + 31 * SECOND], // first of day two
      ['e', T + DAY + 92 * SECOND], // second of day two
      ['f', T + 2 * DAY], // day three
    ])

    expect(answers).toEqual([false, false, true, false, false, false])
  })

  // Catches overall-refused calls being counted toward the day.
  it('does not count calls refused by the overall cap', () => {
    const limited = limiter({ perDay: 3, overall: 2 })

    const answers = run(limited, [
      ['a', T],
      ['b', T],
      ['c', T], // refused: overall
      ['d', T], // refused: overall
      ['e', T + MINUTE], // third accepted call today
      ['f', T + 2 * MINUTE], // fourth: refused by the day
    ])

    expect(answers).toEqual([false, false, true, true, false, true])
  })

  // Catches one caller burning the site's whole day with refused calls.
  it('does not count calls refused by the per-caller limit', () => {
    const limited = limiter({ perCaller: 1, perDay: 2 })

    const answers = run(limited, [['a', T], ['a', T], ['a', T], ['b', T], ['c', T]])

    expect(answers).toEqual([false, true, true, false, true])
  })
})

describe('createRateLimiter — independence', () => {
  // Catches state kept at module level instead of inside each limiter.
  it('two limiters share nothing: callers, overall count or daily count', () => {
    const tight = { perCaller: 1, overall: 1, perDay: 1 }
    const first = limiter(tight)
    const second = limiter(tight)

    const firstAnswers = run(first, [['a', T], ['a', T]])
    const secondAnswer = second('a', T)

    expect(firstAnswers).toEqual([false, true])
    expect(secondAnswer).toBe(false)
  })
})

/* Memory: nothing limited() returns can show these, so they watch the
   Map that holds the callers. Each spy is removed after its test. */
describe('createRateLimiter — memory', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // Catches the stored hits not being cut: a flood from one address would
  // grow its list by one per call, and every call filters the whole list.
  it('stores at most perCaller + 1 hits for a caller who keeps calling', () => {
    const set = vi.spyOn(Map.prototype, 'set')
    const limited = limiter({ perCaller: 3 })

    for (let i = 0; i < 50; i++) limited('a', T + i)

    // Only the window's lists of hits; the daily count is a number per key.
    const stored = set.mock.calls
      .filter(([key, hits]) => key === 'a' && Array.isArray(hits))
      .map(([, hits]) => hits.length)
    expect(stored).toHaveLength(50)
    expect(Math.max(...stored)).toBeLessThanOrEqual(4)
  })

  // Catches the sweep never running (callers from many addresses would
  // pile up for the life of the function), and one that runs on every call
  // instead of once a window. Timeline: the sweep clock starts at T; the
  // sweep at T + 61 s forgets a (61 s old) but not b (31 s old); at
  // T + 95 s b has aged out, but the next sweep is not due until T + 121 s.
  it('forgets callers whose hits have all aged out, once a window', () => {
    const del = vi.spyOn(Map.prototype, 'delete')
    const limited = limiter({})

    run(limited, [
      ['a', T],
      ['b', T + 30 * SECOND],
      ['c', T + 61 * SECOND],
      ['d', T + 95 * SECOND],
    ])

    const forgotten = del.mock.calls.map(([key]) => key).filter((key) => ['a', 'b', 'c', 'd'].includes(key))
    expect(forgotten).toEqual(['a'])
  })
})

describe('caller() — the per-caller daily count', () => {
  // Catches the daily count missing, or an off-by-one in it.
  it('allows perCallerDay calls from one caller in a day window and refuses the next', () => {
    const { caller } = limits({ perCallerDay: 3 })

    const answers = run(caller, [
      ['a', T],
      ['a', T + HOUR],
      ['a', T + 2 * HOUR],
      ['a', T + 3 * HOUR],
    ])

    expect(answers).toEqual([false, false, false, true])
  })

  // Catches one shared daily count for every caller.
  it('does not refuse a second caller because the first used up their day', () => {
    const { caller } = limits({ perCallerDay: 1 })

    const answers = run(caller, [['a', T], ['a', T + HOUR], ['b', T + HOUR]])

    expect(answers).toEqual([false, true, false])
  })

  // Catches calls refused by the window being counted toward the day: the
  // contract counts only calls that passed the window check. Here the third
  // call (refused by the window) must not count, so the call at T + 61 s is
  // the third of the day and the one at T + 122 s the fourth.
  it('counts only calls that passed the per-minute window toward the day', () => {
    const { caller } = limits({ perCaller: 2, perCallerDay: 3 })

    const answers = run(caller, [
      ['a', T],
      ['a', T],
      ['a', T], // refused: window
      ['a', T + 61 * SECOND],
      ['a', T + 122 * SECOND],
    ])

    expect(answers).toEqual([false, false, true, false, true])
  })

  // Catches the daily counts surviving into the next day window.
  it('forgets every daily count when a new day window starts', () => {
    const { caller } = limits({ perCallerDay: 1 })

    const answers = run(caller, [
      ['a', T],
      ['b', T],
      ['a', T + DAY - 1],
      ['a', T + DAY],
      ['b', T + DAY],
    ])

    expect(answers).toEqual([false, false, true, false, false])
  })

  // Catches caller() keeping a day window of its own. shared() starts the
  // day an hour before a's first call, so the day ends 23 h after it.
  it('uses the day window shared() started', () => {
    const { caller, shared } = limits({ perCallerDay: 1 })

    shared(T - HOUR)
    const answers = run(caller, [['a', T], ['a', T + DAY - HOUR - 1], ['a', T + DAY - HOUR]])

    expect(answers).toEqual([false, true, false])
  })

  // Catches shared() keeping a day window of its own. caller() starts the
  // day at T; shared()'s first call an hour later is inside it.
  it('starts the day window shared() counts in', () => {
    const { caller, shared } = limits({ perDay: 1 })

    caller('a', T)
    const answers = [shared(T + HOUR), shared(T + DAY - 1), shared(T + DAY)]

    expect(answers).toEqual([false, true, false])
  })
})

describe('caller() — the 5,000 callers tracked per day', () => {
  /* 5,000 different callers, one call each (of two allowed a day): the
     table is now full. */
  function fullTable() {
    const { caller } = limits({ perCallerDay: 2 })
    for (let i = 0; i < 5000; i++) caller(`c${i}`, T)
    return caller
  }

  // Catches a full table refusing new callers (the contract: they are simply
  // not tracked per day), or tracking them anyway (no memory bound).
  it('never refuses a caller beyond the first 5,000 for the daily count', () => {
    const caller = fullTable()

    const answers = run(caller, [['new', T], ['new', T + HOUR], ['new', T + 2 * HOUR]])

    expect(answers).toEqual([false, false, false])
  })

  // Catches tracked callers no longer counting once the table is full (their
  // second call must still be recorded, so the third is refused), and an
  // off-by-one that leaves the 5,000th untracked.
  it('keeps counting the first and the 5,000th caller after the table is full', () => {
    const caller = fullTable()
    caller('new', T)

    const answers = run(caller, [
      ['c0', T + HOUR],
      ['c0', T + 2 * HOUR],
      ['c4999', T + HOUR],
      ['c4999', T + 2 * HOUR],
    ])

    expect(answers).toEqual([false, true, false, true])
  })
})

describe('shared() — on its own', () => {
  // Catches the overall cap being checked before the day rolls over. Run
  // without caller(), which would roll the day over first and hide it. The
  // first call after a day ends (c) starts the next day even though the
  // overall cap refuses it, so that day ends at T + 48 h; checked the other
  // way round, the day would start at d and f would be refused.
  it('starts the next day window at a call the overall cap refuses', () => {
    const { shared } = limits({ perDay: 2, overall: 1 })

    const answers = [
      shared(T),
      shared(T + DAY - 30 * SECOND),
      shared(T + DAY), // refused: overall
      shared(T + DAY + 31 * SECOND),
      shared(T + DAY + 92 * SECOND),
      shared(T + 2 * DAY),
    ]

    expect(answers).toEqual([false, false, true, false, false, false])
  })
})

describe('caller() and shared() — independent counts', () => {
  // Catches caller() charging the shared budget.
  it('caller() never uses up the shared limits', () => {
    const { caller, shared } = limits({ perDay: 1, overall: 1 })

    for (let i = 0; i < 5; i++) caller(`k${i}`, T)

    expect(shared(T)).toBe(false)
  })

  // Catches shared() charging a caller's own limits.
  it("shared() never uses up a caller's limits", () => {
    const { caller, shared } = limits({ perCaller: 1, perCallerDay: 1 })

    for (let i = 0; i < 5; i++) shared(T)

    expect(caller('a', T)).toBe(false)
  })

  // Catches a default of 0 or undefined for `now` in shared().
  it('shared() uses the current time when no time is given', () => {
    const { shared } = limits({ overall: 1 })

    const answers = [shared(Date.now() - MINUTE - 5 * SECOND), shared(), shared()]

    expect(answers).toEqual([false, false, true])
  })
})

describe('callerKey', () => {
  // Each row catches one step of the contract; expected values by hand.
  it.each([
    ['an IPv4 address, as is', '203.0.113.7', '203.0.113.7'],
    ['surrounding whitespace, trimmed', '  203.0.113.7 ', '203.0.113.7'],
    ['"unknown", as is', 'unknown', 'unknown'],
    ['upper case, lowered', 'UNKNOWN', 'unknown'],
    ['IPv4 written as IPv6, as is', '::ffff:203.0.113.7', '::ffff:203.0.113.7'],
    ['IPv4 written as IPv6 in upper case, lowered', '::FFFF:203.0.113.7', '::ffff:203.0.113.7'],
    ['a full IPv6 address, to its /64', '2001:db8:abcd:12:1:2:3:4', '2001:db8:abcd:12::/64'],
    ['leading zeros, upper case and "::"', '2001:0DB8:ABCD:0012::9', '2001:db8:abcd:12::/64'],
    ['"::" standing for zeros inside the /64', '2001:db8::1', '2001:db8:0:0::/64'],
    ['all-zero groups written out', '2001:0db8:0000:0000::1', '2001:db8:0:0::/64'],
    ['loopback', '::1', '0:0:0:0::/64'],
    ['the all-zero address', '::', '0:0:0:0::/64'],
    ['"::" at the end', '2001:db8:1::', '2001:db8:1:0::/64'],
    ['"::" counted against the groups after it', 'fe80::1:2:3:4:5', 'fe80:0:0:1::/64'],
    ['more than eight groups, without throwing', '1:2:3:4:5:6:7:8:9::1', '1:2:3:4::/64'],
  ])('%s', (_name, address, expected) => {
    expect(callerKey(address)).toBe(expected)
  })

  // Catches a key that still depends on the last 64 bits, or on how the
  // address happens to be written: one connection owns the whole /64.
  it('gives every address in one /64, however it is written, the same key', () => {
    const writings = []
    for (let i = 1; i <= 50; i++) {
      const h = i.toString(16)
      writings.push(
        `2001:db8:abcd:12:${h}:${h}:${h}:${h}`,
        `2001:0DB8:ABCD:0012:0000:0000:0000:${h.padStart(4, '0')}`,
        `2001:db8:abcd:12::${h}`,
        `2001:db8:abcd:12:${h}::`
      )
    }

    const keys = new Set(writings.map(callerKey))

    expect([...keys]).toEqual(['2001:db8:abcd:12::/64'])
  })

  // Catches a key cut too short (to the /48 or less): neighbours in other
  // /64s would share one limit.
  it('gives addresses in different /64s different keys', () => {
    const addresses = ['2001:db8:abcd:12::1', '2001:db8:abcd:13::1', '2001:db8:abce:12::1', '2001:db9:abcd:12::1']

    const keys = new Set(addresses.map(callerKey))

    expect(keys.size).toBe(4)
  })
})
