/*
  POST /api/chat — the only server-side piece of this site.

  Takes { message, history } from the chat widget, sends the question to
  Gemini together with the instruction built by src/lib/systemPrompt.js
  (Mina's real data from src/data, plus the assistant's rules), and returns
  { reply }.

  The API key lives in GEMINI_API_KEY and never reaches the browser. This
  endpoint is public: anyone can call it directly regardless of what the UI
  exposes, so every limit below is load-bearing, not decoration. In the
  order a request meets them:

    method, content type     POST with a JSON body only
    same site                a browser on another site is refused
    rate limits              per caller, and for everyone together
                             (src/lib/rateLimit.js)
    size                     the body, the question, the earlier questions
    prompt injection         visitor text is cleaned and fenced before it
                             goes to the model, and a reply that quotes the
                             assistant's rules is thrown away
                             (src/lib/promptGuard.js)

  Whenever this endpoint refuses or fails, the chat widget answers from the
  site's own data instead, so a visitor never sees an error.

  Written against the raw Node req/res API rather than Vercel's res.json()
  helpers so the same handler runs unmodified under the Vite dev middleware.
*/
import { MAX_MESSAGE_CHARS, MAX_HISTORY_TURNS } from '../src/data/chatLimits.js'
import { cleanText, leaksPrompt, visitorTurn } from '../src/lib/promptGuard.js'
import { callerKey, createRateLimiter } from '../src/lib/rateLimit.js'
import { buildSystemPrompt } from '../src/lib/systemPrompt.js'

// The default is Google's cheapest text model. Checked against Google's docs
// on 2026-12-13: still available with no shutdown date, but Google only
// serves the 2.5 models to projects that have used them before. If a new key
// is refused, set GEMINI_MODEL in Vercel to a newer flash-lite model (no
// change to this file needed). The site keeps working either way: the chat
// answers from its own data when this endpoint fails.
// GEMINI_MODEL is typed by hand into a dashboard, so it is tidied before it
// goes into a URL: spaces and a pasted "models/" prefix are dropped, and
// anything that is not a plain model name (including the literal string
// "undefined", which process.env produces from an unset value) falls back to
// the default.
// If a "thinking" model is ever chosen here, its thinking is paid for out of
// MAX_OUTPUT_TOKENS and the reply can come back empty or cut short; raise
// the cap rather than sending a thinkingConfig, which the lite models reject.
const DEFAULT_MODEL = 'gemini-2.5-flash-lite'
const envModel = String(process.env.GEMINI_MODEL ?? '').trim().replace(/^models\//, '')
const MODEL =
  /^[a-z0-9][a-z0-9.-]*$/i.test(envModel) && envModel !== 'undefined' ? envModel : DEFAULT_MODEL
const ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

const MAX_OUTPUT_TOKENS = 300
// Short enough to answer before the platform's own limit on how long a
// function may run, so the visitor gets our error (and the local answer)
// rather than a platform error page.
const UPSTREAM_TIMEOUT_MS = 8_000
// A real request is a 500-character question plus six earlier ones: about
// 4 kB at most. Anything far beyond that is not the chat widget.
const MAX_BODY_BYTES = 16_000
// 300 tokens is roughly 1,200 characters; this is a backstop, not the cap.
const MAX_REPLY_CHARS = 2_000

// One visitor: 8 requests a minute and 60 a day. Everyone together, per
// running copy of this function: 40 questions a minute and 300 a day sent on
// to the AI, which caps what a flood from many addresses can cost. One
// visitor can use at most a fifth of the day's budget. See
// src/lib/rateLimit.js.
const limits = createRateLimiter({
  windowMs: 60_000,
  perCaller: 8,
  perCallerDay: 60,
  overall: 40,
  perDay: 300,
})

const UNAVAILABLE = 'The assistant is unavailable right now.'
const TOO_MANY = 'Too many messages — give it a minute.'

// Vercel sets x-real-ip itself; x-forwarded-for can carry client-written hops.
function clientKey(req) {
  return callerKey(
    req.headers['x-real-ip'] ||
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown'
  )
}

function isJsonRequest(req) {
  const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  return type === 'application/json'
}

// No Origin header (curl, server-to-server) is allowed; a foreign or
// unparsable one is not, and neither is a browser saying "cross-site".
function isCrossSite(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return true
  const origin = req.headers.origin
  if (!origin) return false

  let originHost
  try {
    originHost = new URL(origin).host.toLowerCase()
  } catch {
    return true
  }

  // Behind a proxy the public hostname can arrive in x-forwarded-host while
  // Host carries an internal one, so a match on either counts as same-site.
  const ourHosts = [req.headers['x-forwarded-host'], req.headers.host]
    .filter(Boolean)
    .map((h) => String(h).split(',')[0].trim().toLowerCase())
  return !ourHosts.includes(originHost)
}

/* history is the visitor's own earlier questions: plain strings, or the
   legacy { who: 'user', text } shape an old cached page may still send.
   Bot turns and anything else are dropped, so a caller can never put words
   in the model's mouth. Each one is cleaned like the question itself. */
function earlierQuestions(history) {
  if (!Array.isArray(history)) return []
  return history
    .map((item) => {
      if (typeof item === 'string') return item
      if (item && item.who === 'user' && typeof item.text === 'string') return item.text
      return null
    })
    .filter((q) => q !== null)
    .map((q) => cleanText(q, MAX_MESSAGE_CHARS))
    // Dropped before the newest few are kept, so blanks cannot push real
    // questions out of the list.
    .filter(Boolean)
    .slice(-MAX_HISTORY_TURNS)
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  // An answer is for the visitor who asked: no cache may keep or share it.
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

/* A reply that hit the token cap stops mid-sentence. Cut it back to the last
   full sentence, unless that would throw away most of it. A sentence end is
   a full stop, "!" or "?" followed by a space or a new line, with at least
   two lower-case letters or digits before it: that skips the dots inside
   "B.S." and "e.g.", which are not the end of anything. */
const SENTENCE_END = /(?<=[a-z0-9)"'\]]{2})[.!?](?=\s)/g

function endAtSentence(reply) {
  const end = [...reply.matchAll(SENTENCE_END)].at(-1)?.index ?? -1
  return end > reply.length / 2 ? reply.slice(0, end + 1) : reply
}

class TooLarge extends Error {}

async function readBody(req) {
  // Vercel hands over an already-parsed body; the dev server a raw stream.
  if (req.body) {
    if (typeof req.body === 'string') {
      // Measured before it is parsed, so a huge string costs nothing more.
      if (req.body.length > MAX_BODY_BYTES) throw new TooLarge()
      return JSON.parse(req.body)
    }
    if (JSON.stringify(req.body).length > MAX_BODY_BYTES) throw new TooLarge()
    return req.body
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    // Stop reading as soon as it is too big, not after buffering all of it.
    if (size > MAX_BODY_BYTES) throw new TooLarge()
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return send(res, 405, { error: 'Method not allowed' })
  }

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    console.error('GEMINI_API_KEY is not set')
    return send(res, 500, { error: 'Assistant is not configured.' })
  }

  if (!isJsonRequest(req)) return send(res, 415, { error: 'Unsupported request.' })
  if (isCrossSite(req)) return send(res, 403, { error: 'Not allowed.' })

  // This caller's own limits, before any more work is done for them.
  if (limits.caller(clientKey(req))) return send(res, 429, { error: TOO_MANY })

  let body
  try {
    body = await readBody(req)
  } catch (err) {
    if (err instanceof TooLarge) return send(res, 413, { error: 'Request too large.' })
    return send(res, 400, { error: 'Malformed request.' })
  }
  // Valid JSON that is not a plain object: null, an array, a number, a string.
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { error: 'Malformed request.' })
  }

  const typed = typeof body.message === 'string' ? body.message.trim() : ''
  if (!typed) return send(res, 400, { error: 'Message is required.' })
  if (typed.length > MAX_MESSAGE_CHARS) {
    return send(res, 400, { error: `Keep it under ${MAX_MESSAGE_CHARS} characters.` })
  }
  // Nothing left once invisible characters are gone: there was no question.
  const message = cleanText(typed, MAX_MESSAGE_CHARS)
  if (!message) return send(res, 400, { error: 'Message is required.' })

  // The budget shared by everyone, charged last: only a request that is
  // really about to go to the AI counts, so junk requests cannot use it up.
  if (limits.shared()) return send(res, 429, { error: TOO_MANY })

  const prompt = buildSystemPrompt()
  const text = visitorTurn(message, earlierQuestions(body.history))

  try {
    const upstream = await fetch(ENDPOINT(MODEL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: 0.6,
        },
      }),
    })

    if (!upstream.ok) {
      const detail = await upstream.text()
      console.error('Gemini error', upstream.status, detail.slice(0, 500))
      return send(res, 502, { error: UNAVAILABLE })
    }

    const data = await upstream.json()
    const candidate = data?.candidates?.[0]
    const whole = candidate?.content?.parts?.map((p) => p.text).join('').trim()

    if (!whole) {
      // finishReason says why: SAFETY, MAX_TOKENS (see the note at MODEL), ...
      console.error('Gemini returned no text', candidate?.finishReason, JSON.stringify(data).slice(0, 500))
      return send(res, 502, { error: UNAVAILABLE })
    }
    const reply = candidate.finishReason === 'MAX_TOKENS' ? endAtSentence(whole) : whole
    if (leaksPrompt(reply, prompt)) {
      // Logged without the reply or the question: neither belongs in logs.
      console.error('Reply withheld: it quoted the assistant rules')
      return send(res, 502, { error: UNAVAILABLE })
    }

    return send(res, 200, { reply: reply.slice(0, MAX_REPLY_CHARS) })
  } catch (err) {
    console.error('Chat handler failed:', err?.message ?? String(err))
    return send(res, 502, { error: UNAVAILABLE })
  }
}
