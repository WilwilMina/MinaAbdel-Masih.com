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
