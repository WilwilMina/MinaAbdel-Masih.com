/* Guestbook: the GUESTBOOK section. Visitors read the approved entries and
   sign with an optional name and a one-line message. It reads and sends
   through src/lib/guestbook.js, used for real here: only fetch is stubbed,
   standing in for the Apps Script (GET = the entries, POST = a signature),
   so these tests also prove the section and the library agree. Nothing
   reaches script.google.com.

   The address comes from VITE_GUESTBOOK_URL, read at call time, so each test
   sets it (or removes it) with vi.stubEnv.

   jsdom has no IntersectionObserver, so useNearViewport reports "near" at
   once and the entries load straight away, except in the one test that
   installs a fake observer to prove the load waits for the section.

   The UTC-month tests set process.env.TZ for their own run and put it back
   afterwards; Node applies the change at once. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Guestbook from '../../src/components/Guestbook.jsx'
import { axeViolations } from '../helpers/axe.js'

const URL_OK = 'https://script.google.com/macros/s/TEST/exec'

const LOADING = 'Loading entries...'
const NONE_YET = 'No entries yet. Be the first to sign.'
const LOAD_FAILED = 'The entries could not be loaded right now. You can still sign.'
const SIGNING = 'Signing...'
const SIGNED = 'Signed. Your entry shows up here once I approve it.'
const SIGN_FAILED = 'That did not go through. Please try again in a minute.'

const DATE = '2026-12-14T10:00:00.000Z' // "Dec 2026" in every timezone

const HTML_LOGIN =
  '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>Sign in</body></html>'

/* A fetch Response with both text() and json(), so the tests do not care
   which one the library reads. */
const reply = (body) => {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) }
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/* fetch as the Apps Script. `load` answers the GET, `sign` the POST. Each is
   a JSON value, a raw string, an Error (the network failed), or a deferred()
   (the request stays open until the test settles it). */
function stubScript({ load = { result: 'success', entries: [] }, sign = { result: 'success' } } = {}) {
  const answer = (spec) => {
    if (spec instanceof Error) return Promise.reject(spec)
    if (spec && typeof spec.promise?.then === 'function') return spec.promise.then(reply)
    return Promise.resolve(reply(spec))
  }
  const fetchMock = vi.fn((url, init) => answer(init?.method === 'POST' ? sign : load))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const entry = (i, extra = {}) => ({ name: `Visitor ${i}`, message: `Message number ${i}`, date: DATE, ...extra })
const loaded = (entries) => ({ result: 'success', entries })

const posts = () => fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
const sentFields = (call) => Object.fromEntries(new URLSearchParams(call[1].body))

const section = () => screen.getByRole('region', { name: 'GUESTBOOK' })
const nameField = () => screen.getByLabelText('Name (optional)')
const messageField = () => screen.getByLabelText('Message')
const signButton = () => screen.getByRole('button', { name: 'Sign the guestbook' })
const status = () => screen.getByRole('status')
const items = () => within(section()).queryAllByRole('listitem')
const honeypot = () => document.querySelector('[name="Website"]')

/* Renders with the given script answers and waits for the load to settle. */
async function renderLoaded(script, settledText) {
  stubScript(script)
  const view = render(<Guestbook />)
  if (settledText) await screen.findByText(settledText)
  return view
}

async function sign(user, { name = '', message }) {
  if (name) await user.type(nameField(), name)
  await user.type(messageField(), message)
  await user.click(signButton())
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Guestbook without a usable address', () => {
  // The env var is missing until Mina deploys the script. Catches an empty
  // heading and a dead form shipping, or a request to "undefined".
  it.each([
    ['not set', undefined],
    ['not an Apps Script address', 'https://evil.example/macros/s/x/exec'],
  ])('renders nothing and fetches nothing when VITE_GUESTBOOK_URL is %s', async (_, value) => {
    vi.stubEnv('VITE_GUESTBOOK_URL', value)
    const fetchMock = stubScript()

    const { container } = render(<Guestbook />)
    await act(async () => {})

    expect(container.innerHTML).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('Guestbook — the section and the form', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // Catches a section with no name (not a landmark), a lost id (nav links
  // and the e2e test find it by #guestbook), or the heading at the wrong level.
  it('is a region with id "guestbook", named by its level-2 "GUESTBOOK" heading', async () => {
    await renderLoaded(undefined, NONE_YET)

    expect(section().id).toBe('guestbook')
    expect(section().tagName).toBe('SECTION')
    expect(within(section()).getByRole('heading', { level: 2, name: 'GUESTBOOK' })).toBeTruthy()
  })

  // axe accepts a placeholder as a name, so the visible <label> is proven
  // here. Catches the name made required, the message made optional, or
  // either limit drifting from what the script accepts (40 / 140).
  it('has a labelled optional Name (max 40), a labelled required Message (max 140) and a "Sign the guestbook" button', async () => {
    await renderLoaded(undefined, NONE_YET)
    const labelled = (el) => {
      expect(el.labels?.[0]?.tagName).toBe('LABEL')
      return el
    }

    const name = labelled(nameField())
    expect(name.maxLength).toBe(40)
    expect(name.required).toBe(false)

    const message = labelled(messageField())
    expect(message.maxLength).toBe(140)
    expect(message.required).toBe(true)

    expect(signButton().getAttribute('type') ?? 'submit').toBe('submit')
  })

  it('starts with an empty status region', async () => {
    await renderLoaded(undefined, NONE_YET)

    expect(status().textContent).toBe('')
  })

  // Catches a count that never updates, counts the name, or shows the
  // wrong limit.
  it('shows a character count of "0 / 140" that follows what is typed in the message', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)
    expect(screen.getByText('0 / 140')).toBeTruthy()

    await user.type(nameField(), 'Ada')
    await user.type(messageField(), 'Hello')

    expect(screen.getByText('5 / 140')).toBeTruthy()
    expect(screen.queryByText('0 / 140')).toBeNull()
  })

  // R4: the honeypot is invisible to people, so a screen reader must not
  // announce it and Tab must not reach it.
  it('has a hidden "Website" honeypot, out of the tab order, inside an aria-hidden wrapper', async () => {
    await renderLoaded(undefined, NONE_YET)

    const trap = honeypot()
    expect(trap).not.toBeNull()
    expect(section().contains(trap)).toBe(true)
    expect(trap.tabIndex).toBe(-1)
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull()
  })
})

describe('Guestbook — loading the entries', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // The section sits near the bottom of the page. Catches every visitor
  // paying for a request to Google on page load, whether or not they scroll.
  it('fetches only once the section comes near the viewport', async () => {
    const observers = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          this.callback = callback
          this.targets = new Set()
          observers.push(this)
        }
        observe(el) { this.targets.add(el) }
        unobserve(el) { this.targets.delete(el) }
        disconnect() { this.targets.clear() }
        takeRecords() { return [] }
      }
    )
    const fetchMock = stubScript()
    render(<Guestbook />)
    await act(async () => {})

    expect(fetchMock).not.toHaveBeenCalled()

    await act(async () => {
      observers.forEach((o) => {
        if (o.targets.size) o.callback([...o.targets].map((target) => ({ target, isIntersecting: true })), o)
      })
    })

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0][0]).toBe(URL_OK)
  })

  it('says "Loading entries..." while the request is open', async () => {
    stubScript({ load: deferred() })
    render(<Guestbook />)

    expect(await screen.findByText(LOADING)).toBeTruthy()
  })

  // Catches a blank space (or a stuck "Loading...") when nobody has signed.
  it('says "No entries yet. Be the first to sign." when there are none', async () => {
    await renderLoaded({ load: loaded([]) })

    expect(await screen.findByText(NONE_YET)).toBeTruthy()
    expect(screen.queryByText(LOADING)).toBeNull()
    expect(items()).toHaveLength(0)
  })

  // Catches a stuck "Loading entries...", an empty list that looks like
  // "nobody signed", or the error escaping and taking the page down.
  it.each([
    ['the network fails', new TypeError('Failed to fetch')],
    ['the script answers with an HTML login page', HTML_LOGIN],
    ['the script reports an error', { result: 'error', reason: 'busy' }],
  ])('says the entries could not be loaded when %s', async (_, load) => {
    await renderLoaded({ load })

    expect(await screen.findByText(LOAD_FAILED)).toBeTruthy()
    expect(screen.queryByText(LOADING)).toBeNull()
    expect(screen.queryByText(NONE_YET)).toBeNull()
  })

  // Reading and signing are separate requests. Catches the form being
  // hidden or disabled because the list could not load.
  it('still lets a visitor sign after the entries failed to load', async () => {
    const user = userEvent.setup()
    await renderLoaded({ load: new TypeError('Failed to fetch') }, LOAD_FAILED)

    await sign(user, { message: 'Still here' })

    expect(await screen.findByText(SIGNED)).toBeTruthy()
    expect(posts()).toHaveLength(1)
  })
})

describe('Guestbook — showing the entries', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // Catches the name or message missing, the date shown raw (an ISO
  // timestamp), or the separator lost.
  it('shows each entry as a list item with its message and a "<name> · <Mon YYYY>" by-line', async () => {
    await renderLoaded({ load: loaded([{ name: 'Zoë', message: 'Great site!', date: DATE }]) }, 'Great site!')

    const [item] = items()
    expect(items()).toHaveLength(1)
    expect(item.textContent).toContain('Great site!')
    expect(item.textContent).toContain('Zoë · Dec 2026')
    expect(item.textContent).not.toContain('2026-12-14')
  })

  // Catches a by-line that starts with " · " or reads "undefined".
  it('signs an entry with no name as "Anonymous"', async () => {
    await renderLoaded({ load: loaded([{ name: '', message: 'Nice work', date: DATE }]) }, 'Nice work')

    expect(items()[0].textContent).toContain('Anonymous · Dec 2026')
  })

  // The script sends UTC timestamps; the month must not depend on where the
  // visitor is. Each case runs in a timezone where the local month differs
  // from the UTC one, so it catches the timeZone: 'UTC' option going missing.
  it.each([
    ['2026-12-01T00:30:00.000Z', 'Dec 2026', 'America/Los_Angeles'],
    ['2026-11-30T23:30:00.000Z', 'Nov 2026', 'Asia/Tokyo'],
  ])('dates %s as "%s" (the UTC month) even in %s', async (date, expected, timeZone) => {
    const before = process.env.TZ
    process.env.TZ = timeZone
    try {
      await renderLoaded({ load: loaded([{ name: 'Ada', message: 'Hello there', date }]) }, 'Hello there')

      expect(items()[0].textContent).toContain(`Ada · ${expected}`)
    } finally {
      if (before === undefined) delete process.env.TZ
      else process.env.TZ = before
    }
  })

  // Catches "Invalid Date" or "NaN" on the page when a Sheet cell holds
  // something that is not a date.
  it.each([
    ['unparseable', 'someday'],
    ['empty', ''],
  ])('shows the name alone when the date is %s', async (_, date) => {
    await renderLoaded({ load: loaded([{ name: 'Ada', message: 'Hello there', date }]) }, 'Hello there')

    const text = items()[0].textContent
    expect(text).toContain('Ada')
    expect(text).not.toContain('·')
    expect(text).not.toMatch(/invalid|nan|undefined/i)
  })

  // Entries are text strangers typed. Catches dangerouslySetInnerHTML or
  // any other HTML rendering of them (a stored XSS on the live site).
  it('shows a message containing HTML as literal text and creates no element from it', async () => {
    const attack = '<img src=x onerror=alert(1)>'
    await renderLoaded({ load: loaded([{ name: '<b>bold</b>', message: attack, date: DATE }]) }, attack)

    expect(screen.getByText(attack)).toBeTruthy()
    expect(section().querySelector('img')).toBeNull()
    expect(section().querySelector('b')).toBeNull()
  })

  // Seven is the smallest list that needs the button. Catches the cut-off
  // moved, the total miscounted, or the button left behind after use.
  it('shows the first 6 of 7 entries and a "Show all 7 entries" button that reveals the rest and goes away', async () => {
    const user = userEvent.setup()
    const all = Array.from({ length: 7 }, (_, i) => entry(i + 1))
    await renderLoaded({ load: loaded(all) }, 'Message number 1')

    expect(items().map((li) => within(li).queryByText(/^Message number \d+$/)?.textContent)).toEqual(
      ['Message number 1', 'Message number 2', 'Message number 3', 'Message number 4', 'Message number 5', 'Message number 6']
    )

    await user.click(screen.getByRole('button', { name: 'Show all 7 entries' }))

    expect(items()).toHaveLength(7)
    expect(within(items()[6]).getByText('Message number 7')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /show all/i })).toBeNull()
  })

  it('shows all 6 entries, with no "Show all" button, when there are exactly 6', async () => {
    await renderLoaded({ load: loaded(Array.from({ length: 6 }, (_, i) => entry(i + 1))) }, 'Message number 1')

    expect(items()).toHaveLength(6)
    expect(screen.queryByRole('button', { name: /show all/i })).toBeNull()
  })

  // One axe pass with a full list and the button: catches a list item
  // outside a list, an unnamed control, or a focusable honeypot inside
  // aria-hidden.
  it('has no axe violations with entries loaded', async () => {
    const { container } = await renderLoaded(
      { load: loaded(Array.from({ length: 7 }, (_, i) => entry(i + 1))) },
      'Message number 1'
    )

    expect(await axeViolations(container)).toEqual([])
  })
})

describe('Guestbook — signing', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // Catches the fields swapped, the honeypot sent along, or the wrong
  // address used.
  it('sends the typed name and message to the guestbook address', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)

    await sign(user, { name: 'Ada', message: 'Hello there' })

    expect(posts()).toHaveLength(1)
    expect(posts()[0][0]).toBe(URL_OK)
    expect(sentFields(posts()[0])).toEqual({ name: 'Ada', message: 'Hello there' })
  })

  // Catches a visitor left with no feedback, or able to fire a second
  // request, while the slow Apps Script works; and the button stuck
  // disabled once it answers.
  it('reads "Signing..." with the button disabled while the request is open, then enables the button again', async () => {
    const user = userEvent.setup()
    const pending = deferred()
    await renderLoaded({ sign: pending }, NONE_YET)

    await sign(user, { message: 'Hello there' })

    expect(status().textContent).toBe(SIGNING)
    expect(signButton().disabled).toBe(true)

    await act(async () => pending.resolve({ result: 'success' }))

    await waitFor(() => expect(signButton().disabled).toBe(false))
  })

  // Catches the success text claiming the entry is live (it waits for
  // approval), or the form keeping the text so a second click signs twice.
  it('on success shows the approval message, empties both fields and resets the count', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)

    await sign(user, { name: 'Ada', message: 'Hello there' })

    expect(await screen.findByText(SIGNED)).toBeTruthy()
    expect(status().textContent).toBe(SIGNED)
    expect(nameField().value).toBe('')
    expect(messageField().value).toBe('')
    expect(screen.getByText('0 / 140')).toBeTruthy()
  })

  // Entries show only after Mina approves them in the Sheet. Catches the
  // new message being pushed into the list straight away, which would show
  // unmoderated text to the visitor and imply everyone else sees it too.
  it('does not add the new entry to the list', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)

    await sign(user, { name: 'Ada', message: 'Hello there' })
    await screen.findByText(SIGNED)

    expect(items()).toHaveLength(0)
    expect(screen.queryByText('Hello there')).toBeNull()
    expect(screen.getByText(NONE_YET)).toBeTruthy()
  })

  // Catches a failure reported as success, or the visitor's text wiped so
  // they must type it again.
  it.each([
    ['the script reports an error with no reason', { result: 'error' }, SIGN_FAILED],
    ['the script gives a reason it has no words for', { result: 'error', reason: 'server' }, SIGN_FAILED],
    // "toString" is on every object: it must not be read as a known reason.
    ['the reason is an inherited property name', { result: 'error', reason: 'toString' }, SIGN_FAILED],
    ['the network fails', new TypeError('Failed to fetch'), SIGN_FAILED],
    // The script's own reasons get a line that says what to do about it.
    ['the script refuses links', { result: 'error', reason: 'links' }, /Links and HTML are not allowed/],
    ['the entry is too long', { result: 'error', reason: 'too-long' }, /too long/i],
    ['the hourly cap is reached', { result: 'error', reason: 'busy' }, /busy right now.*try again later/i],
  ])('when %s, says why it did not go through and keeps the typed text', async (_, signAnswer, expected) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    await renderLoaded({ sign: signAnswer }, NONE_YET)

    await sign(user, { name: 'Ada', message: 'Hello there' })

    expect(await screen.findByText(expected)).toBeTruthy()
    expect(nameField().value).toBe('Ada')
    expect(messageField().value).toBe('Hello there')
  })

  // Keyboard users: the button they pressed disappears, so focus must land
  // on the first entry it revealed, not fall back to the top of the page.
  it('"Show all" moves focus to the first newly shown entry', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 8 }, (_, i) => ({
      name: `N${i}`,
      message: `Entry number ${i}`,
      date: '2026-12-14T10:00:00.000Z',
    }))
    await renderLoaded({ load: loaded(many) }, 'Entry number 0')

    await user.click(screen.getByRole('button', { name: 'Show all 8 entries' }))

    const seventh = screen.getByText('Entry number 6').closest('li')
    expect(document.activeElement).toBe(seventh)
  })

  // A name written with right-to-left override characters must not be able
  // to reorder the date printed after it.
  it('wraps each name in <bdi>', async () => {
    await renderLoaded({ load: loaded([{ name: 'Ada', message: 'Hi', date: '' }]) }, 'Hi')

    expect(screen.getByText('Ada').tagName).toBe('BDI')
  })

  // R4: bots fill every field. Catches the honeypot being ignored (the spam
  // reaches the Sheet) or answered differently from a real success, message
  // or emptied fields (the bot learns it was caught).
  it('with the Website honeypot filled, sends nothing but answers exactly like a success', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)
    fireEvent.change(honeypot(), { target: { value: 'https://spam.example' } })

    await sign(user, { name: 'Bot', message: 'Buy now' })

    expect(await screen.findByText(SIGNED)).toBeTruthy()
    expect(posts()).toHaveLength(0)
    expect(nameField().value).toBe('')
    expect(messageField().value).toBe('')
  })

  // The browser's "required" check accepts spaces. Catches a blank entry
  // sent to the script (it refuses it, so the visitor would see a vague
  // failure) or no word to the visitor at all.
  it('does not send a message of only spaces and says "Write a message first."', async () => {
    const user = userEvent.setup()
    await renderLoaded(undefined, NONE_YET)

    await sign(user, { name: 'Ada', message: '    ' })

    expect(status().textContent).toBe('Write a message first.')
    expect(posts()).toHaveLength(0)
  })

  // The disabled button stops a second click, but Enter in a field submits
  // the form directly. Catches a missing in-flight guard (two rows in the
  // Sheet for one signature).
  it('ignores a second submit while the first is still in flight', async () => {
    const user = userEvent.setup()
    await renderLoaded({ sign: deferred() }, NONE_YET)
    await user.type(messageField(), 'Hello there')
    const form = messageField().closest('form')

    fireEvent.submit(form)
    fireEvent.submit(form)
    await act(async () => {})

    expect(posts()).toHaveLength(1)
  })
})
