/* Smoke test: the built site opens in a real browser without crashing.

   Reduced motion is requested so the skills section renders its pill
   fallback instead of the WebGL canvas — that keeps this test fast and
   independent of the machine's graphics support. The default viewport is
   wider than the nav's 720px breakpoint, so the desktop nav links are the visible
   ones. */
import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('the home page loads without script errors and shows the hero and the nav', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Mina Abdel-Masih', exact: true })).toBeVisible()
  await expect(page.locator('#hero').getByRole('link', { name: /resume/i })).toBeVisible()
  await expect(page.locator('ul.nav-links').getByRole('link', { name: 'WORK', exact: true })).toBeVisible()

  expect(errors).toEqual([])
})
