/*
  POST /api/chat — the only server-side piece of this site.

  Takes { message, history } from the chat widget, sends the question to
  Gemini together with the instruction built by src/lib/systemPrompt.js
  (Mina's real data from src/data, plus the assistant's rules), and returns
  { reply }.

  The API key lives in GEMINI_API_KEY and never reaches the browser. This
  endpoint is public: anyone can call it directly regardless of what the UI
  exposes, so every limit below is load-bearing, not decoration.

  Written against the raw Node req/res API rather than Vercel's res.json()
  helpers so the same handler runs unmodified under the Vite dev middleware.
*/
import { MAX_MESSAGE_CHARS, MAX_HISTORY_TURNS } from '../src/data/chatLimits.js'
import { buildSystemPrompt } from '../src/lib/systemPrompt.js'

// The default is Google's cheapest text model. Checked against Google's docs
// on 2026-12-13: still available with no shutdown date, but Google only
// serves the 2.5 models to projects that have used them before. If a new key
// is refused, set GEMINI_MODEL in Vercel to a newer flash-lite model (no
// change to this file needed). The site keeps working either way: the chat
// answers from its own data when this endpoint fails.
// Guard against an env var that exists but holds the literal string
// "undefined" — process.env stringifies whatever it is assigned.
const envModel = process.env.GEMINI_MODEL
const MODEL =
  envModel && envModel !== 'undefined' ? envModel : 'gemini-2.5-flash-lite'
const ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

const MAX_OUTPUT_TOKENS = 300
const UPSTREAM_TIMEOUT_MS = 10_000

// Best-effort rate limiting. Serverless instances don't share memory, so this
// caps a single warm instance rather than the endpoint globally — paired with
// the token/length caps it bounds the damage. Swap for Vercel KV / Upstash if
// this ever gets abused for real.
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 8
const hits = new Map()
let lastSweep = Date.now()

function rateLimited(ip) {
  const now = Date.now()
  // Once per window, forget only the callers whose hits have ALL aged out.
  // Never clear wholesale: that would unblock whoever is over the limit.
  if (now - lastSweep >= RATE_WINDOW_MS) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key)
    }
    lastSweep = now
  }
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS)
  recent.push(now)
  // Keep only as many hits as it takes to know someone is over the limit, so
  // a flood from one caller cannot grow its own entry without bound.
  hits.set(ip, recent.slice(-(RATE_MAX + 1)))
  return recent.length > RATE_MAX
}

// Vercel sets x-real-ip itself; x-forwarded-for can carry client-written hops.
function clientKey(req) {
  return (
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
   in the model's mouth. */
function earlierQuestions(history) {
  if (!Array.isArray(history)) return []
  return history
    .map((item) => {
      if (typeof item === 'string') return item
      if (item && item.who === 'user' && typeof item.text === 'string') return item.text
      return null
    })
    .filter((q) => q !== null)
    .slice(-MAX_HISTORY_TURNS)
    .map((q) => q.slice(0, MAX_MESSAGE_CHARS))
}

function userTurnText(message, questions) {
  if (questions.length === 0) return message
  return `Earlier questions in this conversation:\n${questions
    .map((q) => `- ${q}`)
    .join('\n')}\n\nCurrent question: ${message}`
}

function send(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

async function readBody(req) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' })

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    console.error('GEMINI_API_KEY is not set')
    return send(res, 500, { error: 'Assistant is not configured.' })
  }

  if (!isJsonRequest(req)) return send(res, 415, { error: 'Unsupported request.' })
  if (isCrossSite(req)) return send(res, 403, { error: 'Not allowed.' })

  if (rateLimited(clientKey(req))) {
    return send(res, 429, { error: 'Too many messages — give it a minute.' })
  }

  let body
  try {
    body = await readBody(req)
  } catch {
    return send(res, 400, { error: 'Malformed request.' })
  }
  // Valid JSON that is not a plain object: null, an array, a number, a string.
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { error: 'Malformed request.' })
  }

  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!message) return send(res, 400, { error: 'Message is required.' })
  if (message.length > MAX_MESSAGE_CHARS) {
    return send(res, 400, { error: `Keep it under ${MAX_MESSAGE_CHARS} characters.` })
  }

  const text = userTurnText(message, earlierQuestions(body.history))

  try {
    const upstream = await fetch(ENDPOINT(MODEL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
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
      return send(res, 502, { error: 'The assistant is unavailable right now.' })
    }

    const data = await upstream.json()
    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim()

    if (!reply) {
      console.error('Gemini returned no text', JSON.stringify(data).slice(0, 500))
      return send(res, 502, { error: 'The assistant is unavailable right now.' })
    }

    return send(res, 200, { reply })
  } catch (err) {
    console.error('Chat handler failed:', err.message)
    return send(res, 502, { error: 'The assistant is unavailable right now.' })
  }
}
