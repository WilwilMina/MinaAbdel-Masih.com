/* Real-browser checks for package SITE-WIDE, plus confirmation of earlier
   packages that jsdom cannot give (computed CSS, real focus, real network).

   Reduced motion is requested for every test except the 3D one, so the
   skills section stays on its pills and nothing here depends on WebGL.
   Nothing submits the contact form or uses the chat's "Ask other questions"
   mode, so no test reaches the Google Sheet or Gemini. */
import { expect, test } from '@playwright/test'
import { answers, questions } from '../src/data/faq.js'

test.use({ reducedMotion: 'reduce' })

const GOOGLE_FONTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com'])
const unquote = (name) => name.trim().replace(/^["']|["']$/g, '')

test('R1/R2: icons are self-hosted and render their glyphs', async ({ page, baseURL }) => {
  const ownHost = new URL(baseURL).host
  const foreign = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (!/^https?:$/.test(url.protocol)) return
    if (url.host === ownHost || GOOGLE_FONTS.has(url.hostname)) return
    foreign.push(url.href)
  })

  await page.goto('/')

  // One solid and one brands icon. The hero, Contact and the footer have no
  // icons any more: the solid one is in the chat window (opened from the
  // bottom-right launcher), the brands one on a skills pill (reduced motion keeps
  // the skills section on its pills).
  await page.getByRole('button', { name: /open chat/i }).click()
  for (const selector of ['.chat-window i.fa-solid.fa-chevron-down', '#skills i.fa-brands.fa-python']) {
    const readGlyph = () =>
      page.locator(selector).evaluate((el) => {
        const s = getComputedStyle(el, '::before')
        return { family: s.fontFamily, weight: s.fontWeight, content: s.content }
      })
    // Polled: the old kit injects its stylesheets after load.
    await expect.poll(async () => (await readGlyph()).family, { message: selector }).toMatch(/Font Awesome/)
    const glyph = await readGlyph()
    expect(['none', 'normal', '""'], `${selector} has a glyph`).not.toContain(glyph.content)

    const family = unquote(glyph.family.split(',')[0])
    await expect
      .poll(
        () =>
          page.evaluate(
            ({ family, weight }) =>
              document.fonts.check(`${weight} 16px "${family}"`) &&
              [...document.fonts].some(
                (f) => f.family.replace(/^["']|["']$/g, '') === family && f.status === 'loaded'
              ),
            { family, weight: glyph.weight }
          ),
        { message: `${family} (${glyph.weight}) loaded for ${selector}` }
      )
      .toBe(true)
  }

  expect(foreign).toEqual([])

  // The icon styles (about 22 kB compressed) must not sit in the stylesheet
  // that index.html links, because that one blocks first paint: measured on
  // a slow connection it cost about 85 ms. They load in their own file, after
  // the page has rendered — which is also how the old kit delivered them.
  const blocking = await page.evaluate(async () => {
    const html = await (await fetch('/')).text()
    const hrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="(\/assets\/[^"]+\.css)"/g)].map(
      (m) => m[1]
    )
    const sheets = await Promise.all(hrefs.map(async (href) => (await fetch(href)).text()))
    return { count: hrefs.length, withIconRules: hrefs.filter((_, i) => sheets[i].includes('Font Awesome')) }
  })
  expect(blocking.count, 'index.html links its own stylesheet').toBeGreaterThan(0)
  expect(blocking.withIconRules, 'render-blocking stylesheets that carry the icon rules').toEqual([])
})

test.describe('3D skills', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } })

  test('R4: the canvas chunk and textures wait until the Skills section is scrolled near', async ({ page }) => {
    const lazy = []
    page.on('request', (req) => {
      const path = new URL(req.url()).pathname
      if (/\/SkillsCanvas-[^/]*\.js$/.test(path) || path.startsWith('/tech/')) lazy.push(path)
    })

    await page.goto('/', { waitUntil: 'networkidle' })

    const gap = await page
      .locator('#skills')
      .evaluate((el) => el.getBoundingClientRect().top - window.innerHeight)
    expect(gap, 'precondition: #skills starts well below the first screen').toBeGreaterThan(600)
    expect(lazy).toEqual([])

    await page.locator('#skills').scrollIntoViewIfNeeded()

    await expect.poll(() => lazy.some((p) => p.includes('SkillsCanvas'))).toBe(true)
    await expect(page.locator('#skills canvas')).toBeAttached({ timeout: 15_000 })
  })
})

test.describe('mobile nav', () => {
  test.use({ viewport: { width: 375, height: 800 } })

  // jsdom cannot apply display: none, so only a real browser can show that
  // the closed menu's aria-hidden links are also out of the Tab order.
  test('Tab skips the closed menu links, and Enter on the hamburger puts them next', async ({ page }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: 'Toggle navigation menu' })

    await page.locator('#main-nav').getByRole('link', { name: /MINA\.EXE/ }).focus()
    await page.keyboard.press('Tab')
    await expect(toggle).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Tab')
    await expect(page.locator('#nav-menu').getByRole('link', { name: 'WORK', exact: true })).toBeFocused()
  })
})

// jsdom has no real showModal(), focus return or Escape handling; only a
// browser can show the dialog opening, counting, and handing focus back.
test('Enter on the first featured card opens its project and counts it; Escape closes it and returns focus', async ({ page }) => {
  await page.goto('/')

  const card = page.locator('#projects article').first().getByRole('button')
  const dialog = page.locator('dialog')

  await card.focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(page.locator('#main-nav')).toContainText('1 / 10')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(card).toBeFocused()
})

test('the contact fields are visible without any click, each with a visible label', async ({ page }) => {
  await page.goto('/')

  const contact = page.locator('#contact')
  await contact.scrollIntoViewIfNeeded()

  for (const label of ['Name', 'Email', 'Message']) {
    await expect(contact.locator('label', { hasText: label }).first()).toBeVisible()
    await expect(contact.getByLabel(label, { exact: true })).toBeVisible()
  }
})

test('a canned chat question chosen by keyboard keeps focus while the bot types', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open chat/i }).click()

  const chat = page.getByRole('dialog', { name: "Mina's assistant" })
  const question = questions[0]
  const option = chat.getByRole('button', { name: question.text, exact: true })

  await option.focus()
  await page.keyboard.press('Enter')

  const typing = chat.getByText('Assistant is typing')
  await expect(typing).toBeAttached()
  await expect(option).toBeFocused()
  await expect(typing).toBeAttached() // still typing: focus was checked mid-reply

  await expect(chat.getByText(answers[question.key], { exact: true })).toBeVisible()
  await expect(option).toBeFocused()
})
