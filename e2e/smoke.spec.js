/* Smoke test: the built site opens in a real browser without crashing.

   Reduced motion is requested so the skills section renders its pill
   fallback instead of the WebGL canvas — that keeps this test fast and
   independent of the machine's graphics support. */
import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('the home page loads and shows the hero without script errors', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Mina Abdel-Masih.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View My Work' })).toBeVisible()
  expect(errors).toEqual([])
})
