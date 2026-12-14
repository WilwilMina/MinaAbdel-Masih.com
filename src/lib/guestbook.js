/*
  guestbook — reads and signs the site's guestbook, which lives in a Google
  Sheet behind a Google Apps Script web app (scripts/guestbook.gs, deployed
  by Mina). An entry only shows once Mina has approved it in the sheet.

    guestbookUrl()       the script's address from VITE_GUESTBOOK_URL, or
                         null when it is not set (or is not an Apps Script
                         address). null means: no guestbook on the page.
    fetchEntries()       the approved entries, newest first:
                         [{ name, message, date }]
    signGuestbook(entry) sends { name, message }; resolves when the script
                         says it was saved, rejects with an Error otherwise.
                         When the script gave a reason for refusing, the
                         Error carries it as `reason`.

  The address is public, like the contact form's: it is not a secret key.
  Like that script, this one answers HTTP 200 even when it fails, so only
  result === "success" in its JSON counts.

  Whatever comes back is treated as untrusted text: trimmed to the same
  limits the form enforces, and only ever rendered as text by Guestbook.jsx.
*/
import { MAX_ENTRIES, MAX_MESSAGE, MAX_NAME } from '../data/guestbookLimits.js'

export function guestbookUrl() {
  const raw = import.meta.env.VITE_GUESTBOOK_URL
  if (typeof raw !== 'string') return null
  try {
    const url = new URL(raw.trim())
    // Only a real Apps Script address: a mistyped variable must not point
    // the form somewhere else.
    return url.protocol === 'https:' && url.hostname === 'script.google.com' ? url.href : null
  } catch {
    return null
  }
}

/* The address, or an Error when the guestbook is switched off. Without this,
   fetch(null) would quietly request "/null" from the site itself. */
function requireUrl() {
  const url = guestbookUrl()
  if (!url) throw new Error('The guestbook is not set up.')
  return url
}

async function readJson(response) {
  let body
  try {
    body = JSON.parse(await response.text())
  } catch {
    throw new Error('Guestbook script did not answer with JSON.')
  }
  if (body?.result !== 'success') {
    const error = new Error(`Guestbook script reported "${body?.result}".`)
    // Why it said no ("links", "too-long", "busy"...), for a useful message.
    if (typeof body?.reason === 'string') error.reason = body.reason
    throw error
  }
  return body
}

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

export async function fetchEntries() {
  const body = await readJson(await fetch(requireUrl()))
  if (!Array.isArray(body.entries)) throw new Error('Guestbook script sent no entries.')

  return body.entries
    .map((entry) => ({
      name: text(entry?.name, MAX_NAME),
      message: text(entry?.message, MAX_MESSAGE),
      date: text(entry?.date, 30),
    }))
    .filter((entry) => entry.message)
    .slice(0, MAX_ENTRIES)
}

export async function signGuestbook({ name, message }) {
  // Form-encoded, so the browser sends it without a CORS preflight, which
  // Apps Script cannot answer.
  const url = requireUrl()
  const body = new URLSearchParams({ name: name.trim(), message: message.trim() })
  return readJson(await fetch(url, { method: 'POST', body }))
}
