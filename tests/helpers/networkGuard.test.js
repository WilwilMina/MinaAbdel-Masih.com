// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* tests/setup.js replaces fetch for every test file, so a test that forgets
   to stub it gets a rejection instead of a real request to Gemini, the
   contact form's Sheet or the live site. */
import { afterEach, describe, expect, it, vi } from 'vitest'

const NO_NETWORK = 'No network in tests: stub fetch in this test.'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the fetch guard in tests/setup.js', () => {
  // Catches the guard being removed: an unstubbed fetch would reach the
  // network (and spend paid Gemini quota).
  it('rejects an unstubbed fetch with the "stub fetch" message', async () => {
    await expect(fetch('https://example.test/')).rejects.toThrow(NO_NETWORK)
  })

  // Catches the guard being installed in a way vi.unstubAllGlobals() undoes
  // (as vi.stubGlobal would be): every test after the first unstub would
  // have real fetch back.
  it('is back in place after a test stubs fetch and unstubs all globals', async () => {
    vi.stubGlobal('fetch', vi.fn())

    vi.unstubAllGlobals()

    await expect(fetch('https://example.test/')).rejects.toThrow(NO_NETWORK)
  })
})
