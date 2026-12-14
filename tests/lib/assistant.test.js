// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* askAssistant — the client side of the chat: one POST to /api/chat, a
   plain-text reply back, and an error message that is always safe to show a
   visitor.

   fetch is stubbed in every test, so nothing here reaches /api/chat. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { askAssistant } from '../../src/lib/assistant.js'

const UNAVAILABLE = 'The assistant is unavailable right now.'

const json = (status, payload) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const stubFetch = (impl) => {
  const mock = vi.fn(impl)
  vi.stubGlobal('fetch', mock)
  return mock
}

/* Resolves to whatever the promise rejected with, or fails the test if it
   resolved. */
const rejectionOf = (promise) =>
  promise.then(
    (value) => {
      throw new Error(`expected a rejection, got ${JSON.stringify(value)}`)
    },
    (err) => err
  )

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/* The reply a visitor sees for a model reply of `reply`. */
const shown = async (reply) => {
  stubFetch(async () => json(200, { reply }))
  return askAssistant('Hi?', [])
}

describe('askAssistant — giving up on a stalled connection', () => {
  // Catches the signal being dropped from the request: a stalled connection
  // would leave the typing cursor blinking for ever, with no local answer.
  // The wait must be longer than the server's own 8 s wait for Gemini, or the
  // client gives up on an answer that is still on its way.
  it('passes fetch a timeout signal, longer than the server-side 8 s wait, when AbortSignal.timeout exists', async () => {
    const signal = new AbortController().signal
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal)
    const fetchMock = stubFetch(async () => json(200, { reply: 'Sure.' }))

    await askAssistant('Hi?', [])

    expect(fetchMock.mock.calls[0][1].signal).toBe(signal)
    expect(timeout).toHaveBeenCalledTimes(1)
    expect(timeout.mock.calls[0][0]).toBeGreaterThan(8000)
  })

  // Catches the feature check being dropped: an older browser would throw a
  // TypeError before the request is even sent.
  it.each([
    ['AbortSignal has no timeout()', {}],
    ['there is no AbortSignal at all', undefined],
  ])('sends the request with no signal when %s', async (_name, stand) => {
    const response = json(200, { reply: 'Sure.' })
    const fetchMock = stubFetch(async () => response)
    vi.stubGlobal('AbortSignal', stand)

    await expect(askAssistant('Hi?', [])).resolves.toBe('Sure.')
    expect(fetchMock.mock.calls[0][1].signal).toBeUndefined()
  })

  // Catches the timeout's DOMException reaching the page instead of the
  // fixed line.
  it('throws the fixed unavailable line when the timeout aborts the request', async () => {
    const controller = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
    stubFetch(
      (_url, init) =>
        new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)))
    )

    const pending = rejectionOf(askAssistant('Hi?', []))
    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))
    const err = await pending

    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe(UNAVAILABLE)
  })
})

describe('askAssistant — markdown the model slips in', () => {
  // Catches Python's dunder names being rewritten: on this site "__init__"
  // is far more likely than underscore-style bold, so underscores are kept.
  it('leaves __double underscores__ alone, so __init__ stays __init__', async () => {
    await expect(shown('He wrote the __init__ method himself.')).resolves.toBe(
      'He wrote the __init__ method himself.'
    )
  })

  // Catches a literal "# " or "### " at the start of a line.
  it('drops heading marks at the start of a line and leaves the heading text', async () => {
    await expect(shown('# Projects\nClarity first.\n### Next\nThe Civic.')).resolves.toBe(
      'Projects\nClarity first.\nNext\nThe Civic.'
    )
  })

  // Catches "#1" (no space after it) or a "#" mid-line being stripped.
  it('leaves a # that is not a heading mark alone', async () => {
    await expect(shown('#1 of 7,793 in C# class')).resolves.toBe('#1 of 7,793 in C# class')
  })

  // Catches the link syntax reaching the chat, or the address being lost.
  it('writes a markdown link as its text with the address in brackets', async () => {
    await expect(shown('See [his GitHub](https://github.com/WilwilMina) for code.')).resolves.toBe(
      'See his GitHub (https://github.com/WilwilMina) for code.'
    )
  })

  // Catches the link rewrite accepting any scheme: a javascript: address
  // must stay visibly odd text, not be dressed up as an ordinary link.
  it('leaves a javascript: link exactly as written', async () => {
    await expect(shown('Click [here](javascript:alert(1)) now.')).resolves.toBe('Click [here](javascript:alert(1)) now.')
  })

  // Catches the old `\s*` before the list marker, which also ate the newline
  // of the blank line and ran the list into the paragraph above it.
  it('keeps the blank line between a paragraph and the bullets that follow it', async () => {
    await expect(shown('Two projects.\n\n- Clarity\n* The Civic')).resolves.toBe('Two projects.\n\n• Clarity\n• The Civic')
  })
})

describe('askAssistant', () => {
  it('R10: POSTs JSON { message, history } to /api/chat with only the newest 6 earlier questions', async () => {
    const fetchMock = stubFetch(async () => json(200, { reply: 'Sure.' }))

    await askAssistant('Now?', ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/chat')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual({
      message: 'Now?',
      history: ['c', 'd', 'e', 'f', 'g', 'h'],
    })
  })

  it('R11: returns the reply with markdown stripped to plain text', async () => {
    stubFetch(async () => json(200, { reply: '**Bold** and `code`\n- item' }))

    await expect(askAssistant('Hi?', [])).resolves.toBe('Bold and code\n• item')
  })

  it("R12: throws the server's own error string when the response is JSON carrying one", async () => {
    stubFetch(async () => json(429, { error: 'Too many messages — give it a minute.' }))

    const err = await rejectionOf(askAssistant('Hi?', []))

    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('Too many messages — give it a minute.')
  })

  it('R12: throws the fixed unavailable text for a network failure, a non-JSON page, or a 2xx with no reply', async () => {
    const failures = {
      network: () => Promise.reject(new TypeError('Failed to fetch')),
      htmlPage: async () =>
        new Response('<html><body>Internal Server Error</body></html>', {
          status: 500,
          headers: { 'Content-Type': 'text/html' },
        }),
      noReply: async () => json(200, {}),
    }

    for (const [name, impl] of Object.entries(failures)) {
      stubFetch(impl)
      const err = await rejectionOf(askAssistant('Hi?', []))
      expect({ name, isError: err instanceof Error, message: err.message }).toEqual({
        name,
        isError: true,
        message: UNAVAILABLE,
      })
    }
  })
})
