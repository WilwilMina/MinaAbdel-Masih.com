/* lib/secrets.js: the easter-egg store (has a secret been found, is the
   secret terminal open, how many times has the Civic driven by), the logo
   click counter, and secretFor(text), which spots the chat's trigger words.

   The store lives at module level and has no reset, and "found" is read from
   localStorage when the module loads. So every test empties localStorage and
   imports the module afresh (vi.resetModules), and a "reload" is just
   another fresh import. State is read through useSecrets(), the way
   components read it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

const KEY = 'mina.secret'
let secrets

async function load() {
  vi.resetModules()
  secrets = await import('../../src/lib/secrets.js')
  return secrets
}

const watch = () => renderHook(() => secrets.useSecrets()).result
const storedKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))

/* Calls logoClicked at each of these times (ms). */
const clickAt = (...times) => act(() => times.forEach((t) => secrets.logoClicked(t)))

beforeEach(async () => {
  localStorage.clear()
  await load()
})
afterEach(() => vi.restoreAllMocks())

describe('secrets store', () => {
  it('starts with nothing found, the terminal closed, no drive-bys and nothing saved', () => {
    const state = watch()

    expect(state.current).toEqual({ found: false, terminalOpen: false, drives: 0 })
    expect(storedKeys()).toEqual([])
  })

  // Catches the terminal opening without counting as a find, closing also
  // forgetting the find, or the find not being saved.
  it('openTerminal opens the terminal and marks a secret found; closeTerminal closes it and keeps the find', () => {
    const state = watch()

    act(() => secrets.openTerminal())
    expect(state.current).toMatchObject({ terminalOpen: true, found: true })
    expect(localStorage.getItem(KEY)).toBe('1')

    act(() => secrets.closeTerminal())
    expect(state.current).toMatchObject({ terminalOpen: false, found: true })
  })

  // Every subscriber (the nav, the banner, the terminal) re-renders on each
  // change. Catches opening an open terminal, or closing a closed one,
  // publishing a new state anyway.
  it('opening an open terminal or closing a closed one re-renders nothing', () => {
    let renders = 0
    renderHook(() => {
      renders += 1
      return secrets.useSecrets()
    })
    const seen = []

    act(() => secrets.closeTerminal())
    seen.push(renders)
    act(() => secrets.openTerminal())
    seen.push(renders)
    act(() => secrets.openTerminal())
    seen.push(renders)

    // One render on mount, one for the real open; none for the two no-ops.
    expect(seen).toEqual([1, 2, 2])
  })

  // Catches a drive-by that only plays once (a flag instead of a count, so a
  // second "vroom" changes nothing), or one that opens the terminal.
  it('driveBy counts every call and marks a secret found, without opening the terminal', () => {
    const state = watch()

    act(() => {
      secrets.driveBy()
      secrets.driveBy()
    })

    expect(state.current).toEqual({ found: true, terminalOpen: false, drives: 2 })
    expect(localStorage.getItem(KEY)).toBe('1')
  })

  // Catches the terminal reopening on reload, drive-bys replaying, or extra
  // keys being written.
  it('saves only the find, as "1" under mina.secret: after a reload it is still found, and nothing else came back', async () => {
    act(() => {
      secrets.openTerminal()
      secrets.driveBy()
    })
    expect(storedKeys()).toEqual([KEY])

    await load()

    expect(watch().current).toEqual({ found: true, terminalOpen: false, drives: 0 })
  })

  // Catches any stored value counting as a find (a leftover "0" or "false"
  // from an older version, or another script reusing the key).
  it('only the stored value "1" counts as found on load', async () => {
    localStorage.setItem(KEY, '0')

    await load()

    expect(watch().current.found).toBe(false)
  })

  // Safari private mode and full quotas throw from localStorage.
  it('loads and still records a find in memory when storage throws', async () => {
    const boom = () => {
      throw new Error('storage unavailable')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom)
    await load()
    const state = watch()
    expect(state.current.found).toBe(false)

    act(() => secrets.driveBy())

    expect(state.current).toMatchObject({ found: true, drives: 1 })
  })
})

describe('logoClicked', () => {
  it('four quick clicks do nothing', () => {
    const state = watch()

    clickAt(0, 100, 200, 300)

    expect(state.current).toMatchObject({ terminalOpen: false, found: false })
  })

  it('the fifth click within 3 seconds of the first opens the terminal', () => {
    const state = watch()

    clickAt(0, 500, 1000, 1500)
    expect(state.current.terminalOpen).toBe(false)
    clickAt(2000)

    expect(state.current).toMatchObject({ terminalOpen: true, found: true })
  })

  // Catches the window edge being exclusive: exactly 3 seconds from the
  // first click to the fifth still counts as "within three seconds".
  it('five clicks exactly 3000 ms from first to last open the terminal', () => {
    const state = watch()

    clickAt(0, 750, 1500, 2250, 3000)

    expect(state.current.terminalOpen).toBe(true)
  })

  // Nav.jsx holds back the link jump only when this returns true. Catches
  // it returning false for the opening click (the #hero jump steals focus
  // from the terminal) or true for an ordinary one (the logo stops working
  // as a link).
  it('returns true only for the click that opens the terminal', () => {
    const got = []

    act(() => [0, 100, 200, 300, 400, 500].forEach((t) => got.push(secrets.logoClicked(t))))

    expect(got).toEqual([false, false, false, false, true, false])
  })

  // Catches counting clicks with no time limit at all.
  it('five clicks spread over more than 3 seconds do nothing', () => {
    const state = watch()

    clickAt(0, 800, 1600, 2400, 3001)

    expect(state.current.terminalOpen).toBe(false)
  })

  // Catches a fixed window that restarts only when it runs out, which would
  // miss five quick clicks that come right after a slow one.
  it('the window slides: clicks at 0, 2000, 2500, 3000, 3500 do nothing, a sixth at 4000 opens it', () => {
    const state = watch()

    clickAt(0, 2000, 2500, 3000, 3500)
    expect(state.current.terminalOpen).toBe(false)
    clickAt(4000)

    expect(state.current.terminalOpen).toBe(true)
  })

  // Catches the count not being reset after opening: the very next click
  // would reopen the terminal the visitor just closed.
  it('starts counting again after opening: four more quick clicks do nothing, a fifth opens it again', () => {
    const state = watch()
    clickAt(0, 100, 200, 300, 400)
    act(() => secrets.closeTerminal())

    clickAt(500, 600, 700, 800)
    expect(state.current.terminalOpen).toBe(false)
    clickAt(900)

    expect(state.current.terminalOpen).toBe(true)
  })
})

describe('secretFor', () => {
  // Catches sudo only working in lower case, alone, or without the spaces
  // trimmed.
  it("returns 'terminal' when the first word is sudo, in any case, with or without arguments", () => {
    const inputs = ['sudo', 'SUDO', 'Sudo', '  sudo  ', 'sudo rm -rf /', 'sudo ls']

    expect(inputs.map((text) => [text, secrets.secretFor(text)])).toEqual(inputs.map((text) => [text, 'terminal']))
  })

  // Catches the separators not being stripped ("1-3-4-2", "1 3 4 2"),
  // punctuation or case breaking "Vroom!", or "vroom vroom" not counting.
  it("returns 'civic' for 1342 however it is separated, and for one or more vrooms", () => {
    const inputs = ['1342', '1-3-4-2', '1 3 4 2', '1.3.4.2', 'vroom', 'Vroom!', 'VROOM', 'vroom vroom', 'vroomvroom']

    expect(inputs.map((text) => [text, secrets.secretFor(text)])).toEqual(inputs.map((text) => [text, 'civic']))
  })

  // Catches a "contains" match (an ordinary question mentioning 1342 or
  // vroom would fire the car and skip the assistant) and sudo matched as a
  // prefix ("sudoku") or a substring ("pseudo").
  it('returns null for everything else, including near misses', () => {
    const inputs = [
      '', '   ', 'hello', '13420', '134', '2431', 'vroom car', 'what is 1342', '1342 vroom', 'vroo',
      'sudoku', 'pseudo', 'is sudo safe?', 'x'.repeat(2000), 'vröom',
    ]

    expect(inputs.map((text) => [text, secrets.secretFor(text)])).toEqual(inputs.map((text) => [text, null]))
  })
})
