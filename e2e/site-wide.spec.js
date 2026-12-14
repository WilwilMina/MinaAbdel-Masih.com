/* Real-browser checks across the whole site: the things jsdom cannot show
   (computed CSS, real keyboard focus, real network requests).

   Reduced motion is requested for every test except the 3D one and the
   Civic drive-by (which needs its animation to run), so the skills section
   stays on its pills and no other test depends on WebGL.
   Nothing submits the contact form or types a question into the chat (only
   its FAQ buttons and the local easter-egg triggers are used), so no test
   reaches the Google Sheet or Gemini. */
import { expect, test } from '@playwright/test'
import { answers, questions } from '../src/data/faq.js'
import { allProjects } from '../src/data/projects.js'

test.use({ reducedMotion: 'reduce' })

const GOOGLE_FONTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com'])

// The skill pills draw inline SVGs; Font Awesome is gone. Only a real browser
// can show the icons have a size on screen and that no icon font is fetched.
test('R1/R2: the skill pill icons are inline SVGs that render, and no icon font is downloaded', async ({ page, baseURL }) => {
  const ownOrigin = new URL(baseURL).origin
  const iconFonts = []
  // Any host other than the site itself and Google Fonts. The security
  // policy in vercel.json allows no others, so a new one would be blocked
  // on the live site; this catches it here first.
  const foreign = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (!/^https?:$/.test(url.protocol) || GOOGLE_FONTS.has(url.hostname)) return
    if (url.origin !== ownOrigin) foreign.push(url.href)
    // Font Awesome's files are named fa-solid-900.woff2, fa-brands-400.woff2
    // and so on. Matched on a path segment that starts with "fa-", not on
    // "fa-" anywhere, since a Vite content hash can contain those letters.
    const fontAwesome = /(^|\/)fa-/.test(url.pathname) || /fontawesome/i.test(url.pathname)
    // The site's own fonts all come from Google, so it should serve no .woff2.
    const ownFont = url.origin === ownOrigin && url.pathname.endsWith('.woff2')
    if (fontAwesome || ownFont) iconFonts.push(url.href)
  })

  await page.goto('/', { waitUntil: 'networkidle' })

  // Reduced motion keeps the skills section on its nine pills.
  const icons = page.locator('#skills .skill-pill svg')
  await expect(icons).toHaveCount(9)
  const sizes = await icons.evaluateAll((svgs) =>
    svgs.map((svg) => {
      const box = svg.getBoundingClientRect()
      return { width: box.width, height: box.height }
    })
  )
  sizes.forEach((size, i) => {
    expect(size.width, `pill ${i + 1} icon width`).toBeGreaterThan(0)
    expect(size.height, `pill ${i + 1} icon height`).toBeGreaterThan(0)
  })

  expect(iconFonts).toEqual([])
  expect(foreign).toEqual([])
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
  // The page has two <dialog>s: this one and the secret terminal.
  const dialog = page.locator('dialog.project-modal')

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

/* The e2e build has no VITE_GUESTBOOK_URL (nothing in .env.local sets it),
   so the guestbook must be absent and silent. If one is ever added to
   .env.local, this test fails on purpose: the build it checks would then
   ship a live guestbook. Scrolled to the bottom so a guestbook that waits
   for the viewport would have had its chance to fetch. */
test('PATCH NOTES shows a v2.0 line; with no guestbook address there is no #guestbook and no request to script.google.com', async ({ page }) => {
  const scriptHits = []
  page.on('request', (req) => {
    if (new URL(req.url()).hostname === 'script.google.com') scriptHits.push(req.url())
  })

  await page.goto('/', { waitUntil: 'networkidle' })
  const notes = page.locator('#patch-notes')
  await notes.scrollIntoViewIfNeeded()

  await expect(notes.getByRole('heading', { level: 2, name: 'PATCH NOTES' })).toBeVisible()
  await expect(notes.getByRole('listitem').filter({ hasText: 'v2.0' })).toHaveCount(1)
  await expect(page.locator('#guestbook')).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  expect(scriptHits).toEqual([])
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

/* Easter eggs. Both triggers are spotted in the browser, so neither test may
   send anything to /api/chat (which `vite preview` does not serve anyway: a
   request there would still show up below). Only a real browser can show
   the nested native dialogs, Escape closing only the top one, focus moving
   in and back, and a CSS animation actually ending. */
function watchChatApi(page) {
  const hits = []
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/chat') hits.push(req.url())
  })
  return hits
}

async function typeInChat(page, line) {
  await page.getByRole('button', { name: /open chat/i }).click()
  const chatInput = page.getByLabel('Ask a question about Mina')
  await chatInput.fill(line)
  await chatInput.press('Enter')
  return chatInput
}

test('sudo in the chat opens the secret terminal; open clarity shows the project over it; Escape closes only the project; exit returns to the chat input', async ({ page }) => {
  const apiHits = watchChatApi(page)
  const clarity = allProjects.find((p) => p.id === 'clarity')
  await page.goto('/')

  const chatInput = await typeInChat(page, 'sudo')

  const terminal = page.getByRole('dialog', { name: 'SECRET MODE UNLOCKED' })
  const command = page.getByRole('textbox', { name: 'Terminal command' })
  await expect(terminal).toBeVisible()
  await expect(terminal.getByRole('heading', { name: 'SECRET MODE UNLOCKED' })).toBeVisible()
  await expect(command).toBeFocused()

  await page.keyboard.type('open clarity')
  await page.keyboard.press('Enter')
  const project = page.getByRole('dialog', { name: clarity.title, exact: true })
  await expect(project).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(project).toBeHidden()
  await expect(terminal).toBeVisible()
  // Keyboard-only: focus comes back to the command box, so "exit" can be typed.
  await expect(command).toBeFocused()

  await page.keyboard.type('exit')
  await page.keyboard.press('Enter')
  await expect(terminal).toBeHidden()
  await expect(chatInput).toBeFocused()
  expect(apiHits).toEqual([])
})

test.describe('easter eggs with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('vroom in the chat replies "Firing order confirmed." and the Civic drives by once, then is gone', async ({ page }) => {
    const apiHits = watchChatApi(page)
    await page.goto('/')

    await typeInChat(page, 'vroom')

    const chat = page.getByRole('dialog', { name: "Mina's assistant" })
    await expect(chat.getByText('Firing order confirmed.', { exact: true })).toBeVisible()
    const car = page.locator('svg.civic-drive')
    await expect(car).toHaveCount(1)
    await expect(car).toHaveCount(0, { timeout: 6_000 })
    expect(apiHits).toEqual([])
  })
})
