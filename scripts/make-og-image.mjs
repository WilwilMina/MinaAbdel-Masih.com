/*
  make-og-image — takes the picture that LinkedIn, iMessage, Slack and the
  rest show when someone shares the site's link: public/og.png, 1200 x 630.

  It is a screenshot of the real hero, so the preview always looks like the
  site. Run it again whenever the hero changes (name, intro, stats):

    npm run build
    npm run preview              (leave it running, in another terminal)
    node scripts/make-og-image.mjs

  Pass a different address as the first argument if the preview is not on
  http://localhost:4173/. Uses the Playwright that the browser tests
  already install; nothing extra is needed.

  index.html points at the picture with its og:image and twitter:image tags.
*/
import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'og.png')
const url = process.argv[2] ?? 'http://localhost:4173/'

// Shrunk a little so the hero's buttons fit in the frame. The "Building /
// Learning" line and the chat button would be cut off or in the way.
const CARD_STYLE = `
  html { zoom: 0.9; }
  .hero-now, .chat-launcher { visibility: hidden !important; }
`

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  // No animation, so the shot never catches something half-way.
  reducedMotion: 'reduce',
})
await page.goto(url, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.addStyleTag({ content: CARD_STYLE })
await page.screenshot({ path: OUT, type: 'png' })
await browser.close()

console.log(`Wrote ${OUT}`)
