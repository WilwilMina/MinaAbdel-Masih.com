/*
  assistant — sends a typed chat question to the site's AI endpoint.

  askAssistant(text, earlierQuestions) POSTs { message, history } to
  /api/chat and resolves to the reply as plain text. `earlierQuestions` is the
  visitor's own earlier questions (strings); only the newest MAX_HISTORY_TURNS
  are sent.

  On any failure it throws. The chat does not show the message (it answers
  from local data instead, see lib/useChatSession.js), but it is still safe
  to show a visitor:
  the server's own `error` string when the response is JSON carrying one,
  otherwise a fixed "unavailable" line. Parser and network messages never
  reach the page.
*/
import { MAX_HISTORY_TURNS } from '../data/chatLimits.js'

const UNAVAILABLE = 'The assistant is unavailable right now.'

/* The model is told to answer in prose, but strip markdown anyway so a slip
   never renders as literal asterisks in the chat. */
function toPlainText(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\n)\s*[*-]\s+/g, '$1• ')
    .trim()
}

export async function askAssistant(text, earlierQuestions = []) {
  let res
  let data
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        history: earlierQuestions.slice(-MAX_HISTORY_TURNS),
      }),
    })
    data = await res.json()
  } catch {
    // Network failure, or a body that is not JSON (a platform error page).
    throw new Error(UNAVAILABLE)
  }

  if (res.ok && typeof data?.reply === 'string' && data.reply.trim()) {
    return toPlainText(data.reply)
  }
  const serverError = typeof data?.error === 'string' && data.error.trim() ? data.error : ''
  throw new Error(serverError || UNAVAILABLE)
}
