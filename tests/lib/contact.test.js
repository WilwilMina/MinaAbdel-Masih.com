// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* sendContactMessage — the one place the contact form talks to the Google
   Apps Script that appends a row to the Sheet.

   The script answers HTTP 200 even when it fails, so the status code proves
   nothing: only a JSON body with result === "success" counts as sent.

   fetch is stubbed in every test with a real Response, so nothing here
   reaches the Apps Script endpoint. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendContactMessage } from '../../src/lib/contact.js'

// The live endpoint; it must match the one in src/lib/contact.js.
// A typo here would silently break the real form, so it is checked exactly.
const SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwek2sckAfbY1mPk9X_K2Upc53cqIP84kW11nxAwUiqjQXoxwU2dDmU4ru1HiPDpDdL/exec'

const respondWith = (body, contentType) =>
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(body, { status: 200, headers: { 'Content-Type': contentType } }),
    ),
  )

const message = () => {
  const fd = new FormData()
  fd.append('Name', 'Ada')
  fd.append('Email', 'ada@test.example')
  fd.append('Message', 'Hello')
  return fd
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sendContactMessage', () => {
  it('R1/R2: POSTs the FormData to the Apps Script URL and resolves when the script reports success', async () => {
    respondWith(JSON.stringify({ result: 'success', row: 12 }), 'application/json')
    const fd = message()

    await sendContactMessage(fd)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      SCRIPT_URL,
      expect.objectContaining({ method: 'POST', body: fd }),
    )
  })

  it('R2: rejects when the script answers 200 with result "error"', async () => {
    respondWith(
      JSON.stringify({ result: 'error', error: 'Exception: Sheet not found' }),
      'application/json',
    )

    await expect(sendContactMessage(message())).rejects.toBeInstanceOf(Error)
  })

  it('R2: rejects when the body is an HTML page instead of JSON (login or error page)', async () => {
    respondWith(
      '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>Sign in</body></html>',
      'text/html; charset=utf-8',
    )

    await expect(sendContactMessage(message())).rejects.toBeInstanceOf(Error)
  })
})
