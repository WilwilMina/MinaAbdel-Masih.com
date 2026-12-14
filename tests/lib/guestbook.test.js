// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* guestbook.js — the guestbook's only link to its Google Apps Script:
   guestbookUrl() decides whether there is a usable address at all,
   fetchEntries() reads the approved entries, signGuestbook() sends one.

   The address comes from VITE_GUESTBOOK_URL, read at call time, so each test
   sets it with vi.stubEnv. beforeEach removes it first, so a value someone
   later puts in .env.local can never leak into the "unset" cases.

   fetch is stubbed in every test, so nothing here reaches script.google.com.
   The fake response offers both text() and json(), so the tests do not care
   which one the code reads. Like the contact script, the Apps Script answers
   200 even when it fails: only the JSON body says whether it worked. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchEntries, guestbookUrl, signGuestbook } from '../../src/lib/guestbook.js'
import { MAX_ENTRIES, MAX_MESSAGE, MAX_NAME } from '../../src/data/guestbookLimits.js'

const URL_OK = 'https://script.google.com/macros/s/TEST/exec'

const reply = (body) => {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  return {
    ok: true,
    status: 200,
    text: async () => text,
    json: async () => JSON.parse(text),
  }
}

/* fetch answers every request with `body` (a JSON value, or a raw string). */
const respondWith = (body) => vi.stubGlobal('fetch', vi.fn(async () => reply(body)))

const HTML_LOGIN =
  '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>Sign in</body></html>'

beforeEach(() => {
  vi.stubEnv('VITE_GUESTBOOK_URL', undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('guestbook limits', () => {
  // Catches the form and the reader disagreeing with the Apps Script's own
  // checks (written to the same numbers in scripts/guestbook.gs).
  it('are 40 characters for a name, 140 for a message and 50 entries shown', () => {
    expect({ MAX_NAME, MAX_MESSAGE, MAX_ENTRIES }).toEqual({ MAX_NAME: 40, MAX_MESSAGE: 140, MAX_ENTRIES: 50 })
  })
})

describe('guestbookUrl', () => {
  // Catches the raw env string (with its stray spaces) being used as is.
  it('returns the Apps Script address, trimmed', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', `  ${URL_OK}\n`)

    expect(guestbookUrl()).toBe(URL_OK)
  })

  // new URL() lower-cases the scheme and host; the check must run on the
  // parsed address, not on the typed string.
  it('normalises the address the way the URL parser does', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', 'HTTPS://SCRIPT.GOOGLE.COM/macros/s/TEST/exec')

    expect(guestbookUrl()).toBe(URL_OK)
  })

  // The address is built into the public bundle and the form posts to it.
  // Catches a typo, plain http (the entry would travel unencrypted), or any
  // host other than Google's script server: a look-alike or a sub-domain
  // trick would send visitors' messages somewhere else.
  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['not a URL', 'not a url'],
    ['plain http', 'http://script.google.com/macros/s/TEST/exec'],
    ['another host', 'https://evil.example/macros/s/x/exec'],
    ['a look-alike host ending in another domain', 'https://script.google.com.evil.example/x'],
    ['another Google host', 'https://docs.google.com/forms/d/x'],
    ['a host that only ends in "google.com"', 'https://evilgoogle.com/macros/s/x/exec'],
    ['the Apps Script host as a user name in front of another host', 'https://script.google.com@evil.example/x'],
    ['a javascript: address', 'javascript:alert(1)'],
  ])('is null for %s', (_, value) => {
    vi.stubEnv('VITE_GUESTBOOK_URL', value)

    expect(guestbookUrl()).toBeNull()
  })

  it('is null when VITE_GUESTBOOK_URL is not set', () => {
    expect(guestbookUrl()).toBeNull()
  })
})

describe('with the guestbook switched off', () => {
  // VITE_GUESTBOOK_URL is unset (beforeEach above). Catches fetch(null),
  // which the browser sends to "/null" on the site itself, instead of a
  // clear refusal.
  it.each([
    ['fetchEntries', () => fetchEntries()],
    ['signGuestbook', () => signGuestbook({ name: 'Ada', message: 'Hi' })],
  ])('%s rejects with an Error and never calls fetch', async (_, call) => {
    const fetchMock = vi.fn(async () => reply({ result: 'success', entries: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(call()).rejects.toBeInstanceOf(Error)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('fetchEntries', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // Catches a POST (or a body/headers) on the read: an Apps Script GET with
  // no custom headers is a "simple" request with no CORS preflight.
  it('GETs the guestbook address with a plain fetch', async () => {
    respondWith({ result: 'success', entries: [] })

    await fetchEntries()

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe(URL_OK)
    expect(init?.method ?? 'GET').toBe('GET')
    expect(init?.body).toBeUndefined()
  })

  // Catches the raw rows being passed through: extra columns (approved,
  // anything else in the Sheet) would reach the page, and padded text would
  // show with its spaces.
  it('resolves to { name, message, date } objects with trimmed text and nothing else', async () => {
    respondWith({
      result: 'success',
      entries: [{ name: '  Ada  ', message: ' Hello there ', date: ' 2026-12-14T10:00:00.000Z ', approved: true }],
    })

    expect(await fetchEntries()).toEqual([
      { name: 'Ada', message: 'Hello there', date: '2026-12-14T10:00:00.000Z' },
    ])
  })

  // The script checks lengths too, but an edited Sheet row could be longer.
  // Catches a missing cut, the name and message limits swapped, or the cut
  // made before the trim (the leading spaces would use up the limit).
  it('trims, then cuts the name to 40 characters, the message to 140 and the date to 30', async () => {
    respondWith({
      result: 'success',
      entries: [{ name: `  ${'n'.repeat(60)}`, message: `  ${'m'.repeat(200)}`, date: `  ${'d'.repeat(50)}` }],
    })

    expect(await fetchEntries()).toEqual([
      { name: 'n'.repeat(40), message: 'm'.repeat(140), date: 'd'.repeat(30) },
    ])
  })

  // Catches a number or object reaching React as a child (a crash for an
  // object) or being shown as "[object Object]".
  it('turns a field that is not a string into an empty string', async () => {
    respondWith({
      result: 'success',
      entries: [{ name: 42, message: 'Hi', date: { when: 'today' } }],
    })

    expect(await fetchEntries()).toEqual([{ name: '', message: 'Hi', date: '' }])
  })

  // Catches blank cards on the page, and a crash on a broken row: a null or
  // a number in the list has no fields to read.
  it('drops entries whose message is empty after trimming, and rows that are null or a number, without throwing', async () => {
    respondWith({
      result: 'success',
      entries: [
        { name: 'A', message: 'first', date: '' },
        { name: 'B', message: '   ', date: '' },
        null,
        7,
        { name: 'C', message: 12, date: '' },
        { name: 'D' },
        { name: 'E', message: 'last', date: '' },
      ],
    })

    expect(await fetchEntries()).toEqual([
      { name: 'A', message: 'first', date: '' },
      { name: 'E', message: 'last', date: '' },
    ])
  })

  // Catches no cap (a huge Sheet rendered in full), the cap applied before
  // the empty rows are dropped, or the order changed (the script sends
  // newest first; the page must not re-sort).
  it('keeps at most 50 entries, in the order received', async () => {
    const sent = Array.from({ length: 60 }, (_, i) => ({ name: '', message: `m${i}`, date: '' }))
    respondWith({ result: 'success', entries: [{ name: '', message: '', date: '' }, ...sent] })

    const got = await fetchEntries()

    expect(got).toHaveLength(50)
    expect(got[0].message).toBe('m0')
    expect(got[49].message).toBe('m49')
  })

  // The script answers 200 with Google's login page when the deployment is
  // not set to "Anyone", and 200 with an error result when it fails.
  it.each([
    ['the body is an HTML page, not JSON', HTML_LOGIN],
    ['result is not "success"', { result: 'error', reason: 'busy' }],
    ['entries is missing', { result: 'success' }],
    ['entries is not an array', { result: 'success', entries: 'none' }],
  ])('rejects with an Error when %s', async (_, body) => {
    respondWith(body)

    await expect(fetchEntries()).rejects.toBeInstanceOf(Error)
  })

  it('rejects when the network request itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(fetchEntries()).rejects.toBeInstanceOf(Error)
  })
})

describe('signGuestbook', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GUESTBOOK_URL', URL_OK)
  })

  // Catches JSON or FormData being sent (the script reads e.parameter), a
  // Content-Type or other header that triggers a CORS preflight the script
  // cannot answer, untrimmed text, or an extra field such as the honeypot.
  it('POSTs exactly name and message, trimmed, as URLSearchParams with no custom headers', async () => {
    respondWith({ result: 'success' })

    await signGuestbook({ name: '  Ada  ', message: '  Hello there  ' })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe(URL_OK)
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(URLSearchParams)
    expect([...init.body.entries()].sort()).toEqual([
      ['message', 'Hello there'],
      ['name', 'Ada'],
    ])
    expect([...new Headers(init.headers ?? {}).keys()]).toEqual([])
  })

  it('resolves when the script reports success', async () => {
    respondWith({ result: 'success' })

    // Fails the test if the promise rejects.
    await signGuestbook({ name: '', message: 'Hi' })
  })

  // Catches "HTTP 200 means it worked": the visitor would be told it was
  // signed when the script refused it.
  it.each([
    ['the body is an HTML page, not JSON', HTML_LOGIN],
    ['the script reports an error', { result: 'error', reason: 'busy' }],
    ['the body has no result', {}],
  ])('rejects with an Error when %s', async (_, body) => {
    respondWith(body)

    await expect(signGuestbook({ name: 'Ada', message: 'Hi' })).rejects.toBeInstanceOf(Error)
  })

  it('rejects when the network request itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(signGuestbook({ name: 'Ada', message: 'Hi' })).rejects.toBeInstanceOf(Error)
  })

  // The form turns the reason into a specific line ("wait an hour", "no
  // links"). Catches the reason dropped, or the whole body attached.
  it('rejects with an Error whose reason is the script\'s reason, e.g. "busy"', async () => {
    respondWith({ result: 'error', reason: 'busy' })

    const error = await signGuestbook({ name: 'Ada', message: 'Hi' }).catch((e) => e)

    expect(error).toBeInstanceOf(Error)
    expect(error.reason).toBe('busy')
  })

  // The answer is untrusted. Catches a number or an object copied onto the
  // Error, where the form would look it up as if it were a known reason.
  it.each([
    ['a number', 42],
    ['an object', { code: 'busy' }],
    ['null', null],
  ])('rejects with an Error that has no reason property when the reason is %s', async (_, reason) => {
    respondWith({ result: 'error', reason })

    const error = await signGuestbook({ name: 'Ada', message: 'Hi' }).catch((e) => e)

    expect(error).toBeInstanceOf(Error)
    expect(Object.hasOwn(error, 'reason')).toBe(false)
  })
})
