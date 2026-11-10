/*
  contact.js — sends a contact-form message to the Google Apps Script that
  appends it as a row in a Google Sheet.

  The script answers HTTP 200 even when it fails, so the status code proves
  nothing. Its body is JSON like {"result":"success","row":12}; only
  result === "success" counts as sent. Anything else (network error, an
  HTML login or error page, any other result) rejects with an Error.

  Note: SCRIPT_URL is a public form-submission endpoint, not a secret key.
*/
const SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwek2sckAfbY1mPk9X_K2Upc53cqIP84kW11nxAwUiqjQXoxwU2dDmU4ru1HiPDpDdL/exec'

export async function sendContactMessage(formData) {
  const res = await fetch(SCRIPT_URL, { method: 'POST', body: formData })
  const text = await res.text()

  let body
  try {
    body = JSON.parse(text)
  } catch {
    throw new Error('Contact script did not answer with JSON.')
  }

  if (body?.result !== 'success') {
    throw new Error(`Contact script reported "${body?.result}".`)
  }
  return body
}
