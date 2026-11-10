/* Smoke test: the built site opens in a real browser without crashing.

   Reduced motion is requested so the skills section renders its pill
   fallback instead of the WebGL canvas — that keeps this test fast and
   independent of the machine's graphics support. It also proves, in a real
   browser, that the hero's typing text holds still under reduced motion:
   TypingText would start deleting its first word 3 s after mount, so 3.5 s
   after load it must still read that word in full. */
import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

const FIRST_WORD = 'Developer' // TypingText's first default word

test('the home page loads without script errors and the typing text holds still under reduced motion', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Mina Abdel-Masih.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View My Work' })).toBeVisible()

  // The one fixed wait in the suite: the animation would begin at 3 s.
  await page.waitForTimeout(3500)
  // Read once rather than a retrying toHaveText, so a moving word can't
  // pass by coming round again.
  expect(await page.locator('#hero .typing').textContent()).toBe(FIRST_WORD)

  expect(errors).toEqual([])
})
