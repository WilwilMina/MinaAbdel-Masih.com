// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* scripts/guestbook.gs — the guestbook's Google Apps Script, the only thing
   standing between a stranger's POST and Mina's Sheet. It is never bundled
   or run by Node, so these tests read the file as text and run it with
   new Function(), handing it small fakes for the Apps Script services it
   uses (SpreadsheetApp, ContentService, CacheService, LockService, console).
   Nothing here reaches Google.

   The fake Sheet is a grid of cells. Like the real one, appendRow writes
   below the last row holding any value (an unticked tick box's FALSE
   counts), so setUp() filling column D would push new entries far down.
   Rows are stored exactly as appendRow received them, so the formula
   guard's leading apostrophe is visible; doGet tests seed rows by hand to
   stand in for what Mina's Sheet holds.

   Every lock and cache call goes into one ordered log, so a test can tell
   whether the hourly count was read while the lock was held.

   Invisible characters (controls, bidi marks, separators) are always built
   with String.fromCodePoint, never typed: an editing tool in this setup has
   turned \u escapes into the raw characters before, which is how a raw
   U+2028 once broke the script. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { MAX_ENTRIES, MAX_MESSAGE, MAX_NAME } from '../../src/data/guestbookLimits.js'

const SCRIPT_URL = new URL('../../scripts/guestbook.gs', import.meta.url)
const SOURCE = readFileSync(SCRIPT_URL, 'utf8')
const HEADER = ['date', 'name', 'message', 'approved']
const SERVER_ERROR = { result: 'error', reason: 'server' }
const MAX_ROWS = 1000 // a new Sheet's size

const cp = (...points) => String.fromCodePoint(...points)
const NUL = cp(0x0000)
const NEL = cp(0x0085) // a C1 control, not matched by \s
const LINE_SEPARATOR = cp(0x2028)
const PARAGRAPH_SEPARATOR = cp(0x2029)
const LRM = cp(0x200e)
const RLO = cp(0x202e)
const PDF = cp(0x202c)
// Every character in Unicode's Bidi_Control property.
const BIDI_CONTROLS = [0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]
const ACUTE = cp(0x0301) // a combining accent

/* Runs the script against a fresh fake Sheet.
     rows          the data rows under the header
     sheetThrows   an Error the spreadsheet throws on every call (until
                   sheetWorks() is called)
     appendThrows  an Error appendRow alone throws (the lock is already held)
     noTab         the "Guestbook" tab does not exist yet (setUp never run) */
function loadScript({ rows = [], sheetThrows = null, appendThrows = null, noTab = false } = {}) {
  let sheetError = sheetThrows
  let tabExists = !noTab
  const grid = noTab ? [] : [[...HEADER], ...rows.map((row) => [...row])]
  const log = []
  const cache = new Map()
  const cachePuts = []
  const rangeCalls = []

  const hasValue = (row) => Array.isArray(row) && row.some((cell) => cell !== '' && cell != null)
  const lastRow = () => {
    let n = grid.length
    while (n > 0 && !hasValue(grid[n - 1])) n -= 1
    return n
  }
  const setCell = (r, c, value) => {
    while (grid.length < r) grid.push([])
    grid[r - 1][c - 1] = value
  }
  const column = (letter) => letter.charCodeAt(0) - 64
  /* getRange(row, col, numRows, numCols) or getRange('B2:C') -> bounds. */
  const bounds = (ref, size) => {
    if (typeof ref === 'number') {
      const [col, numRows = 1, numCols = 1] = size
      return { r1: ref, c1: col, r2: ref + numRows - 1, c2: col + numCols - 1 }
    }
    const [, c1, r1, c2, r2] = /^([A-Z])(\d+):([A-Z])(\d*)$/.exec(ref)
    return { r1: Number(r1), c1: column(c1), r2: r2 ? Number(r2) : MAX_ROWS, c2: column(c2) }
  }

  const getRange = (ref, ...size) => {
    const label = typeof ref === 'string' ? ref : `R${ref}C${size[0]}x${size[1] ?? 1}x${size[2] ?? 1}`
    const box = bounds(ref, size)
    const range = {}
    const record = (method, args) => {
      rangeCalls.push({ range: label, method, args })
      return range
    }
    Object.assign(range, {
      setValues: (values) => {
        values.forEach((row, i) => row.forEach((value, j) => setCell(box.r1 + i, box.c1 + j, value)))
        return record('setValues', [values])
      },
      setValue: (value) => {
        setCell(box.r1, box.c1, value)
        return record('setValue', [value])
      },
      // As in Sheets: every cell in the range gets the value FALSE.
      insertCheckboxes: () => {
        for (let r = box.r1; r <= box.r2; r += 1) for (let c = box.c1; c <= box.c2; c += 1) setCell(r, c, false)
        return record('insertCheckboxes', [])
      },
      setFontWeight: (weight) => record('setFontWeight', [weight]),
      setNumberFormat: (format) => record('setNumberFormat', [format]),
      setDataValidation: (rule) => record('setDataValidation', [rule]),
    })
    return range
  }

  const sheet = {
    appendRow: (row) => {
      log.push('append')
      if (appendThrows) throw appendThrows
      const r = lastRow() + 1
      while (grid.length < r) grid.push([])
      grid[r - 1] = row
    },
    getDataRange: () => ({
      getValues: () => grid.slice(0, lastRow()).map((row) => HEADER.map((_, i) => row?.[i] ?? '')),
    }),
    getRange,
    getMaxRows: () => MAX_ROWS,
    setFrozenRows: (n) => rangeCalls.push({ range: 'sheet', method: 'setFrozenRows', args: [n] }),
  }
  const book = {
    getSheetByName: (name) => (name === 'Guestbook' && tabExists ? sheet : null),
    insertSheet: (name) => {
      if (name === 'Guestbook') tabExists = true
      return sheet
    },
  }
  const SpreadsheetApp = {
    getActiveSpreadsheet: () => {
      if (sheetError) throw sheetError
      return book
    },
    newDataValidation: () => {
      const rule = {}
      const builder = {
        requireCheckbox: () => {
          rule.checkbox = true
          return builder
        },
        build: () => ({ ...rule }),
      }
      return builder
    },
  }
  const ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (text) => ({
      text,
      mimeType: null,
      setMimeType(type) {
        this.mimeType = type
        return this
      },
    }),
  }
  const CacheService = {
    getScriptCache: () => ({
      get: (key) => {
        log.push(`get ${key}`)
        return cache.has(key) ? cache.get(key) : null
      },
      put: (key, value, seconds) => {
        log.push(`put ${key}`)
        cachePuts.push({ key, value: String(value), seconds })
        cache.set(key, String(value))
      },
      remove: (key) => {
        log.push(`remove ${key}`)
        cache.delete(key)
      },
    }),
  }
  const LockService = {
    getScriptLock: () => ({
      waitLock: () => log.push('wait'),
      releaseLock: () => log.push('release'),
    }),
  }
  const quietConsole = { error: vi.fn(), log: vi.fn() }

  let script
  try {
    script = new Function(
      'SpreadsheetApp',
      'ContentService',
      'CacheService',
      'LockService',
      'console',
      `${SOURCE}\nreturn { doPost, doGet, onEdit, setUp, MAX_NAME, MAX_MESSAGE, MAX_SHOWN }`
    )(SpreadsheetApp, ContentService, CacheService, LockService, quietConsole)
  } catch (error) {
    throw new Error(`scripts/guestbook.gs could not be loaded: ${error.message}`)
  }

  /* Parses a handler's output, checking it was sent as JSON. */
  const answer = (output) => {
    expect(output.mimeType).toBe('application/json')
    return JSON.parse(output.text)
  }

  return {
    ...script,
    post: (parameter) => answer(script.doPost({ parameter })),
    get: () => answer(script.doGet()),
    rawPost: (event) => script.doPost(event),
    /* The data rows under the header, as stored. */
    get rows() {
      return grid.slice(1, lastRow())
    },
    grid,
    lastRow,
    /* The log with the hour number taken out of the counter's key. */
    events: () => log.map((entry) => entry.replace(/posts-\d+/, 'posts')),
    lockEvents: () => log.filter((entry) => ['wait', 'append', 'release'].includes(entry)),
    clearLog: () => {
      log.length = 0
    },
    cache,
    cachePuts,
    rangeCalls,
    sheetWorks: () => {
      sheetError = null
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('guestbook.gs — loading', () => {
  // Apps Script runs on V8. Catches anything V8 refuses to compile: Mina
  // would paste the file in, press Save, and get a syntax error instead of
  // a guestbook. (A raw U+2028 or U+2029 character inside a regex literal is
  // one such thing: both count as line breaks in JavaScript source.)
  it('is JavaScript that V8 can compile', () => {
    expect(() => new Function(SOURCE)).not.toThrow()
  })

  // Invisible characters in source are how the script broke once, and a
  // bidi control can make code read differently from what runs. Catches any
  // raw control, bidi-control, line- or paragraph-separator character in the
  // script, or in this test file (where a tool once put one), other than
  // the line endings themselves.
  it.each([
    ['scripts/guestbook.gs', SOURCE],
    ['this test file', readFileSync(new URL(import.meta.url), 'utf8')],
  ])('%s contains no raw control, bidi-control or separator characters', (_, text) => {
    const found = []
    let line = 1
    for (const ch of text) {
      if (ch === '\n') line += 1
      else if (ch !== '\r' && /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(ch)) {
        found.push(`line ${line}: U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)
      }
    }

    expect(found).toEqual([])
  })

  // Catches the script and the site disagreeing: the form would allow
  // text the script refuses, or the page would cut what the script sent.
  it('uses the same limits as src/data/guestbookLimits.js', () => {
    const { MAX_NAME: name, MAX_MESSAGE: message, MAX_SHOWN: shown } = loadScript()

    expect({ name, message, shown }).toEqual({ name: MAX_NAME, message: MAX_MESSAGE, shown: MAX_ENTRIES })
  })
})

describe('guestbook.gs — setUp', () => {
  // Catches the column order drifting from what doPost writes and doGet reads.
  it('creates the "Guestbook" tab with the header row date, name, message, approved', () => {
    const script = loadScript({ noTab: true })

    script.setUp()

    expect(script.grid[0]).toEqual(HEADER)
  })

  // Filling the approved column with unticked boxes (FALSE values) makes
  // every row count as used, so appendRow writes below row 1000, with no
  // tick box. Catches that: the first entry must land in row 2.
  it('writes nothing below the header, so the first entry lands in row 2', () => {
    const script = loadScript({ noTab: true })
    script.setUp()

    expect(script.lastRow()).toBe(1)
    script.post({ name: 'Ada', message: 'Hello there' })

    expect(script.lastRow()).toBe(2)
    expect(script.grid[1].slice(1)).toEqual(['Ada', 'Hello there', false])
  })

  // Catches "0042" stored as the number 42 or "1/2" as a date: names and
  // messages are kept as typed.
  it('formats B2:C as plain text', () => {
    const script = loadScript({ noTab: true })

    script.setUp()

    expect(script.rangeCalls).toContainEqual({ range: 'B2:C', method: 'setNumberFormat', args: ['@'] })
  })

  // Catches the tick boxes going missing: Mina approves by ticking.
  it('puts tick-box validation (no values) on D2:D', () => {
    const script = loadScript({ noTab: true })

    script.setUp()

    expect(script.rangeCalls).toContainEqual({ range: 'D2:D', method: 'setDataValidation', args: [{ checkbox: true }] })
    expect(script.rangeCalls.filter((call) => call.method === 'insertCheckboxes')).toEqual([])
  })
})

describe('guestbook.gs — doPost', () => {
  // The happy path: catches a row with the columns in the wrong order, the
  // text not stored, or the date missing.
  it('appends one row of [Date, name, message, false] and answers success', () => {
    const script = loadScript()

    expect(script.post({ name: 'Ada', message: 'Hello there' })).toEqual({ result: 'success' })

    expect(script.rows).toHaveLength(1)
    const [date, name, message, approved] = script.rows[0]
    expect(date).toBeInstanceOf(Date)
    expect([name, message]).toEqual(['Ada', 'Hello there'])
    expect(approved).toBe(false)
  })

  // Moderation depends on this. Catches a request that sends approved=true
  // (or anything else) getting its entry published without Mina.
  it('stores approved === false even when the request asks for approved=true', () => {
    const script = loadScript()

    script.post({ name: 'Ada', message: 'Hello there', approved: 'true' })

    expect(script.rows[0][3]).toBe(false)
  })

  // Two requests at once must not both slip under the hourly cap. Catches
  // the count being read or raised before the lock is taken, or the row
  // written after it is released.
  it('reads and raises the hourly count and appends the row while holding the lock', () => {
    const script = loadScript()

    script.post({ name: 'Ada', message: 'Hello there' })

    expect(script.events()).toEqual(['wait', 'get posts', 'put posts', 'append', 'release'])
  })

  // Bots fill every field, including the hidden one. The site's field is
  // "Website"; a bot may send either spelling. Catches the spam landing in
  // the Sheet, or an answer that tells the bot it was caught.
  it.each(['Website', 'website'])('answers success to a filled "%s" honeypot without appending a row', (field) => {
    const script = loadScript()

    expect(script.post({ [field]: 'https://spam.example', name: 'Bot', message: 'Buy now' })).toEqual({
      result: 'success',
    })
    expect(script.rows).toEqual([])
  })

  // Catches an empty row (or a crash) from a direct call with no message,
  // only whitespace, or only invisible bidi marks.
  it.each([
    ['missing', { name: 'Ada' }],
    ['only spaces and line breaks', { name: 'Ada', message: '  \n\t  ' }],
    ['only bidi control characters', { name: 'Ada', message: cp(...BIDI_CONTROLS) }],
  ])('refuses a message that is %s with reason "empty"', (_, params) => {
    const script = loadScript()

    expect(script.post(params)).toEqual({ result: 'error', reason: 'empty' })
    expect(script.rows).toEqual([])
  })

  it('refuses a call with no event object with reason "empty", not "server"', () => {
    const script = loadScript()

    expect(JSON.parse(script.rawPost(undefined).text)).toEqual({ result: 'error', reason: 'empty' })
    expect(script.rows).toEqual([])
  })

  // The form stops long text, but anyone can call the URL directly.
  // Catches a missing check, the limits swapped, or an off-by-one.
  it.each([
    ['a 41-character name', { name: 'n'.repeat(41), message: 'Hi' }],
    ['a 141-character message', { name: 'Ada', message: 'm'.repeat(141) }],
  ])('refuses %s with reason "too-long"', (_, params) => {
    const script = loadScript()

    expect(script.post(params)).toEqual({ result: 'error', reason: 'too-long' })
    expect(script.rows).toEqual([])
  })

  it('accepts a name of exactly 40 characters and a message of exactly 140', () => {
    const script = loadScript()

    expect(script.post({ name: 'n'.repeat(40), message: 'm'.repeat(140) })).toEqual({ result: 'success' })
    expect(script.rows[0].slice(1, 3)).toEqual(['n'.repeat(40), 'm'.repeat(140)])
  })

  // Approved entries are public, so a link would be free advertising.
  // Catches each pattern missing, a case-sensitive check, or the name
  // left unchecked.
  it.each([
    ['an http:// link in the message', { message: 'see http://spam.example' }],
    ['an https:// link in the message', { message: 'see https://spam.example' }],
    ['an upper-case HTTPS:// link', { message: 'see HTTPS://SPAM.EXAMPLE' }],
    ['a www. address in the message', { message: 'visit www.spam.example' }],
    ['an HTML tag in the message', { message: 'hi <b>there</b>' }],
    ['an upper-case tag', { message: 'a <B>shout</B>' }],
    ['a closing tag on its own', { message: 'the end </div>' }],
    ['a script tag', { message: '<script>alert(1)</script>' }],
    ['a www. address in the name', { name: 'www.spam.example', message: 'Hello' }],
    ['an HTML tag in the name', { name: '<img src=x>', message: 'Hello' }],
  ])('refuses %s with reason "links"', (_, params) => {
    const script = loadScript()

    expect(script.post(params)).toEqual({ result: 'error', reason: 'links' })
    expect(script.rows).toEqual([])
  })

  // Only "<" followed by a letter (or "</") is a tag. Catches a check so
  // broad that a heart or a face is refused as HTML.
  it.each(['I <3 this', 'I <3 this >_<', '2 < 3 and 5 > 4'])('accepts "%s"', (message) => {
    const script = loadScript()

    expect(script.post({ name: 'Ada', message })).toEqual({ result: 'success' })
    expect(script.rows[0][2]).toBe(message)
  })

  // One line of plain text per entry. Catches line breaks, tabs, NUL, a C1
  // control (U+0085) or a line/paragraph separator reaching the Sheet, or
  // runs of spaces kept.
  it('stores control characters, line breaks, separators and runs of spaces as single spaces, trimmed', () => {
    const script = loadScript()

    script.post({
      name: `\t Ada${NUL}Lovelace \n`,
      message: ` line one\nline two\r\n\tthree${NUL}four   five${LINE_SEPARATOR}six${NEL}seven${PARAGRAPH_SEPARATOR}eight `,
    })

    expect(script.rows[0].slice(1, 3)).toEqual(['Ada Lovelace', 'line one line two three four five six seven eight'])
  })

  // A right-to-left override in a name would flip the text after it on the
  // page. Catches any bidi control kept, or replaced by a space instead of
  // removed (which would split a word).
  it('removes every bidi control character, joining the text around it', () => {
    const script = loadScript()
    const letters = 'abcdefghijkl'

    script.post({
      name: `${RLO}Ada${PDF}`,
      message: [...letters].map((letter, i) => letter + cp(BIDI_CONTROLS[i])).join(''),
    })

    expect(script.rows[0].slice(1, 3)).toEqual(['Ada', letters])
  })

  // "Zalgo" text stacks accents until it draws over the entries around it.
  // Catches no cut, a cut to some other number, or real accented letters
  // (one to three marks) being damaged. The cut comes before the length
  // check, so a flood that shrinks under the limit is accepted.
  it('cuts a run of combining marks to three per letter and leaves up to three alone', () => {
    const script = loadScript()
    const flood = `a${ACUTE.repeat(100)}b${ACUTE.repeat(100)}`
    const kept = `e${ACUTE} o${ACUTE.repeat(2)} u${ACUTE.repeat(3)}`

    expect(script.post({ name: `Z${ACUTE.repeat(10)}`, message: `${flood} ${kept}` })).toEqual({ result: 'success' })

    expect(script.rows[0].slice(1, 3)).toEqual([
      `Z${ACUTE.repeat(3)}`,
      `a${ACUTE.repeat(3)}b${ACUTE.repeat(3)} ${kept}`,
    ])
  })

  // Sheets (and Excel, on export) runs a cell starting with = + - or @ as a
  // formula. Catches any of the four left unguarded, in either column.
  it.each(['=', '+', '-', '@'])('stores a message starting with "%s" with a leading apostrophe', (lead) => {
    const script = loadScript()

    script.post({ name: 'Ada', message: `${lead}1+1` })

    expect(script.rows[0][2]).toBe(`'${lead}1+1`)
  })

  it('stores a name starting with "=" with a leading apostrophe', () => {
    const script = loadScript()

    script.post({ name: '=HYPERLINK("x")', message: 'Hello' })

    expect(script.rows[0][1]).toBe(`'=HYPERLINK("x")`)
  })

  // The guard runs on the cleaned text. Catches a formula slipping past
  // because the check looked at the raw value.
  it.each([
    ['leading whitespace and a tab', '\t =1+1'],
    ['an invisible left-to-right mark', `${LRM}=1+1`],
  ])('guards a formula hidden behind %s', (_, message) => {
    const script = loadScript()

    script.post({ name: 'Ada', message })

    expect(script.rows[0][2]).toBe("'=1+1")
  })

  // Catches the guard matching anywhere in the text, not only at the start.
  it('leaves text with = + - or @ after the first character unchanged', () => {
    const script = loadScript()

    script.post({ name: 'a@b', message: '1+1=2 - ok' })

    expect(script.rows[0].slice(1, 3)).toEqual(['a@b', '1+1=2 - ok'])
  })

  // One shared limit for everyone. Catches no limit, an off-by-one, a
  // window shorter than the hour, or a limit that never resets.
  it('accepts 30 entries in one hour, refuses more with reason "busy" until the hour turns, then accepts again', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T10:05:00.000Z'))
    const script = loadScript()

    for (let i = 0; i < 30; i += 1) {
      expect(script.post({ name: '', message: `entry ${i}` }), `entry ${i}`).toEqual({ result: 'success' })
    }
    expect(script.post({ name: '', message: 'one too many' })).toEqual({ result: 'error', reason: 'busy' })
    vi.setSystemTime(new Date('2026-12-14T10:59:59.000Z'))
    expect(script.post({ name: '', message: 'still this hour' })).toEqual({ result: 'error', reason: 'busy' })
    expect(script.rows).toHaveLength(30)

    vi.setSystemTime(new Date('2026-12-14T11:00:00.000Z'))
    expect(script.post({ name: '', message: 'next hour' })).toEqual({ result: 'success' })
    expect(script.rows).toHaveLength(31)
  })

  // The busy answer now returns from inside the locked block. Catches the
  // lock left held (every later post waits ten seconds, then fails), the
  // row appended anyway, or the counter raised past the cap.
  it('refuses as "busy" while holding the lock, releases it and appends nothing', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T10:05:00.000Z'))
    const script = loadScript()
    for (let i = 0; i < 30; i += 1) script.post({ name: '', message: `entry ${i}` })
    script.clearLog()

    expect(script.post({ name: '', message: 'one too many' })).toEqual({ result: 'error', reason: 'busy' })

    expect(script.events()).toEqual(['wait', 'get posts', 'release'])
    expect(script.rows).toHaveLength(30)
  })

  // Refused posts must not use up the hour's allowance. Catches the
  // counter moving before the checks.
  it('does not count refused posts toward the hourly limit', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-14T10:05:00.000Z'))
    const script = loadScript()

    for (let i = 0; i < 40; i += 1) script.post({ name: 'Ada', message: 'see www.spam.example' })

    expect(script.post({ name: 'Ada', message: 'Hello there' })).toEqual({ result: 'success' })
  })

  // An error message can name the Sheet, the file or the Google account.
  // Catches the text being echoed to whoever called the URL.
  it('answers { result: "error", reason: "server" } and nothing else when the Sheet throws', () => {
    const script = loadScript({ sheetThrows: new Error('Sheet "Guestbook" of owner@example.com is gone') })

    const output = script.rawPost({ parameter: { name: 'Ada', message: 'Hello there' } })

    expect(JSON.parse(output.text)).toEqual(SERVER_ERROR)
    expect(output.text).not.toMatch(/owner@example\.com|Sheet "Guestbook"/)
  })

  // setUp() not run yet: there is no "Guestbook" tab. Catches a crash that
  // escapes as Google's HTML error page instead of JSON.
  it('answers reason "server" when the Guestbook tab does not exist', () => {
    const script = loadScript({ noTab: true })

    expect(script.post({ name: 'Ada', message: 'Hello there' })).toEqual(SERVER_ERROR)
  })

  // Catches a lock left held after a failed write: every later entry would
  // wait ten seconds and then fail.
  it('releases the lock when appending the row throws', () => {
    const script = loadScript({ appendThrows: new Error('quota') })

    expect(script.post({ name: 'Ada', message: 'Hello there' })).toEqual(SERVER_ERROR)
    expect(script.lockEvents()).toEqual(['wait', 'append', 'release'])
  })
})

describe('guestbook.gs — doGet', () => {
  const at = (iso) => new Date(iso)

  // Catches unticked, half-ticked or text "TRUE" rows going public: only a
  // real tick box value (true) counts as approved.
  it('returns only rows whose approved cell is exactly true', () => {
    const script = loadScript({
      rows: [
        [at('2026-12-01T10:00:00.000Z'), 'A', 'ticked', true],
        [at('2026-12-02T10:00:00.000Z'), 'B', 'unticked', false],
        [at('2026-12-03T10:00:00.000Z'), 'C', 'text TRUE', 'TRUE'],
        [at('2026-12-04T10:00:00.000Z'), 'D', 'number one', 1],
        [at('2026-12-05T10:00:00.000Z'), 'E', 'empty cell', ''],
      ],
    })

    expect(script.get().entries.map((entry) => entry.message)).toEqual(['ticked'])
  })

  // Catches the header row shown as an entry, extra columns (approved)
  // leaking out, or the date sent as something other than an ISO string.
  it('answers success with entries of exactly { date, name, message }, the date as an ISO string', () => {
    const script = loadScript({ rows: [[at('2026-12-14T10:00:00.000Z'), 'Ada', 'Hello there', true]] })

    expect(script.get()).toEqual({
      result: 'success',
      entries: [{ date: '2026-12-14T10:00:00.000Z', name: 'Ada', message: 'Hello there' }],
    })
  })

  // A date cell Mina retyped as text. Catches a crash on toISOString.
  it('sends an empty date when the date cell is not a Date', () => {
    const script = loadScript({ rows: [['yesterday', 'Ada', 'Hello there', true]] })

    expect(script.get().entries[0].date).toBe('')
  })

  // Catches oldest-first order (the page does not re-sort), no cap, or the
  // cap keeping the oldest 50 instead of the newest.
  it('returns at most 50 entries, newest first', () => {
    const rows = Array.from({ length: 60 }, (_, i) => [at(`2026-12-14T10:${String(i).padStart(2, '0')}:00.000Z`), '', `m${i}`, true])
    const script = loadScript({ rows })

    const messages = script.get().entries.map((entry) => entry.message)

    expect(messages).toHaveLength(50)
    expect(messages[0]).toBe('m59')
    expect(messages[49]).toBe('m10')
  })

  // Catches a ticked row whose message Mina cleared showing as a blank card.
  it('leaves out an approved row whose message is empty', () => {
    const script = loadScript({
      rows: [
        [at('2026-12-01T10:00:00.000Z'), 'A', '   ', true],
        [at('2026-12-02T10:00:00.000Z'), 'B', 'kept', true],
      ],
    })

    expect(script.get().entries.map((entry) => entry.name)).toEqual(['B'])
  })

  // The apostrophe is the script's own formula guard. Catches it reaching
  // the page as "'=1+1".
  it('returns a guarded value without its leading apostrophe', () => {
    const script = loadScript({ rows: [[at('2026-12-14T10:00:00.000Z'), "'=Ada", "'@1+1", true]] })

    expect(script.get().entries[0]).toMatchObject({ name: '=Ada', message: '@1+1' })
  })

  // Catches the guard-stripping eating an apostrophe a visitor typed.
  it("keeps an apostrophe that is not in front of = + - or @", () => {
    const script = loadScript({ rows: [[at('2026-12-14T10:00:00.000Z'), "'Ada'", "'quoted' text", true]] })

    expect(script.get().entries[0]).toMatchObject({ name: "'Ada'", message: "'quoted' text" })
  })

  // A cell Mina edited by hand can be longer or span lines. Catches it
  // reaching the page uncut or multi-line.
  it('cleans and cuts an edited cell to 40 / 140 characters', () => {
    const script = loadScript({
      rows: [[at('2026-12-14T10:00:00.000Z'), 'n'.repeat(60), `line\none ${'m'.repeat(200)}`, true]],
    })

    const [entry] = script.get().entries
    expect(entry.name).toBe('n'.repeat(40))
    expect(entry.message).toBe(`line one ${'m'.repeat(131)}`)
  })

  it('answers { result: "error", reason: "server" } and nothing else when the Sheet throws', () => {
    const script = loadScript({ sheetThrows: new Error('Sheet "Guestbook" of owner@example.com is gone') })

    const output = script.doGet()

    expect(JSON.parse(output.text)).toEqual(SERVER_ERROR)
    expect(output.text).not.toMatch(/owner@example\.com/)
  })
})

describe('guestbook.gs — doGet cache', () => {
  const at = (iso) => new Date(iso)
  const ada = [at('2026-12-01T10:00:00.000Z'), 'Ada', 'first', true]
  const bo = [at('2026-12-02T10:00:00.000Z'), 'Bo', 'second', true]
  const names = (answer) => answer.entries.map((entry) => entry.name)

  // A burst of visitors must not re-read the whole Sheet each time.
  // Catches the cache never read, or never written.
  it('answers a second request from the cache, even if the sheet changed in between', () => {
    const script = loadScript({ rows: [ada] })
    expect(names(script.get())).toEqual(['Ada'])

    script.grid.push([...bo])

    expect(names(script.get())).toEqual(['Ada'])
  })

  // Ticking a box must show on the site at once. Catches onEdit missing,
  // removing the wrong key, or the cache surviving it.
  it('reads the sheet again after onEdit()', () => {
    const script = loadScript({ rows: [ada] })
    script.get()
    script.grid.push([...bo])

    script.onEdit()

    expect(names(script.get())).toEqual(['Bo', 'Ada'])
  })

  // Catches a cache with no lifetime (an untick would never take effect
  // without an edit trigger) or the wrong one.
  it('stores the entries under "approved-entries" for 300 seconds', () => {
    const script = loadScript({ rows: [ada] })

    const sent = script.get().entries

    const puts = script.cachePuts.filter((put) => put.key === 'approved-entries')
    expect(puts).toHaveLength(1)
    expect(puts[0].seconds).toBe(300)
    expect(JSON.parse(puts[0].value)).toEqual(sent)
  })

  // Catches a failure being remembered: every visitor for five minutes
  // would see "could not be loaded" after one bad read.
  it('does not cache a failed read; the next request reads the sheet', () => {
    const script = loadScript({ rows: [ada], sheetThrows: new Error('timeout') })
    expect(script.get()).toEqual(SERVER_ERROR)
    expect(script.cache.has('approved-entries')).toBe(false)

    script.sheetWorks()

    expect(names(script.get())).toEqual(['Ada'])
  })
})
