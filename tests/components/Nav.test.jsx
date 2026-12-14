/* R11, R12 — navigation: the MINA.EXE home link, the four section links,
   scroll-spy, the hamburger menu and the projects-explored scoreboard
   (ScoreHud has its own file; its axe check runs here, inside the nav).

   The scroll-spy uses IntersectionObserver, which jsdom lacks: the stub keeps
   the callback so a test can report a section as in view, and records what
   was observed so a test cannot report a section the nav never watches. The
   mobile menu is aria-hidden while closed, so its links are found with
   { hidden: true }. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Nav from '../../src/components/Nav.jsx'
import { axeViolations } from '../helpers/axe.js'

const SECTION_IDS = ['hero', 'projects', 'skills', 'about', 'contact']
const LINKS = [
  ['WORK', '#projects'],
  ['SKILLS', '#skills'],
  ['ABOUT', '#about'],
  ['CONTACT', '#contact'],
]
let reportIntersections
let observed

beforeEach(() => {
  observed = new Set()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        reportIntersections = callback
      }
      observe(el) {
        observed.add(el)
      }
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  SECTION_IDS.forEach((id) => document.getElementById(id)?.remove())
})

function addSections() {
  SECTION_IDS.forEach((id) => {
    const section = document.createElement('section')
    section.id = id
    document.body.appendChild(section)
  })
}

function scrollIntoView(id) {
  const section = document.getElementById(id)
  expect(observed.has(section), `#${id} is observed`).toBe(true)
  act(() => reportIntersections([{ isIntersecting: true, target: section }]))
}

const linksIn = (root) => [...root.querySelectorAll('a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])

describe('Nav', () => {
  it('links home to #hero through the MINA.EXE wordmark and pixel logo', () => {
    render(<Nav />)

    const home = screen.getByRole('link', { name: /MINA\.EXE/ })

    expect(home.getAttribute('href')).toBe('#hero')
    expect(home.classList.contains('nav-logo-link')).toBe(true)
    expect(home.querySelector('svg')).not.toBeNull()
  })

  it('lists WORK, SKILLS, ABOUT, CONTACT in order, with no Home link, in both the desktop list and the mobile menu', () => {
    const { container } = render(<Nav />)

    expect(linksIn(container.querySelector('ul.nav-links'))).toEqual(LINKS)
    expect(linksIn(document.getElementById('nav-menu'))).toEqual(LINKS)
  })

  it('R11: watches the hero, projects, skills, about and contact sections', () => {
    addSections()
    render(<Nav />)

    expect([...observed].map((el) => el.id).sort()).toEqual(['about', 'contact', 'hero', 'projects', 'skills'])
  })

  // The regression: with no Skills link, scrolling through Skills left About lit.
  it('R11: marks both SKILLS links aria-current="location" while Skills is in view, and no other link', () => {
    addSections()
    render(<Nav />)

    scrollIntoView('skills')

    const skills = screen.getAllByRole('link', { name: 'SKILLS', hidden: true })
    expect(skills).toHaveLength(2)
    skills.forEach((link) => expect(link.getAttribute('aria-current')).toBe('location'))
    const others = screen.getAllByRole('link', { hidden: true }).filter((link) => !skills.includes(link))
    expect(others.filter((link) => link.hasAttribute('aria-current'))).toEqual([])
  })

  it('R11: marks no link current once the hero is back in view', () => {
    addSections()
    const { container } = render(<Nav />)
    scrollIntoView('skills')

    scrollIntoView('hero')

    expect(container.querySelectorAll('[aria-current]')).toHaveLength(0)
  })

  it('R12: the hamburger opens the mobile menu it names via aria-controls', async () => {
    render(<Nav />)
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })
    const menu = document.getElementById(toggle.getAttribute('aria-controls'))
    expect(menu).not.toBeNull()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(menu.getAttribute('aria-hidden')).toBe('true')

    await userEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(menu.getAttribute('aria-hidden')).toBe('false')
  })

  it('R12: choosing a link in the mobile menu closes the menu', async () => {
    render(<Nav />)
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })
    const menu = document.getElementById('nav-menu')
    await userEvent.click(toggle)

    await userEvent.click(within(menu).getByRole('link', { name: 'WORK' }))

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(menu.getAttribute('aria-hidden')).toBe('true')
  })

  // Catches the logo jumping to the top while the open menu stays over the
  // page on a phone.
  it('R12: clicking the logo closes the mobile menu', async () => {
    render(<Nav />)
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })
    await userEvent.click(toggle)

    await userEvent.click(screen.getByRole('link', { name: /back to top/i }))

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById('nav-menu').getAttribute('aria-hidden')).toBe('true')
  })

  // Catches a keyboard user being stuck in the open menu, or left on a link
  // that has just been hidden. Focus starts on a menu link, not the toggle,
  // so the test can see focus move.
  it('Escape closes the open menu and puts focus back on the toggle', async () => {
    const user = userEvent.setup()
    render(<Nav />)
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })
    await user.click(toggle)
    within(document.getElementById('nav-menu')).getByRole('link', { name: 'WORK' }).focus()

    await user.keyboard('{Escape}')

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })

  // Catches Escape yanking a visitor out of what they were typing: with the
  // menu left open, an Escape pressed in a field further down the page
  // closes the menu but must not move focus up to the hamburger button.
  it('Escape with focus outside the nav closes the menu and leaves focus there', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Nav />
        <input aria-label="Elsewhere" />
      </>
    )
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })
    await user.click(toggle)
    const field = screen.getByLabelText('Elsewhere')
    field.focus()

    await user.keyboard('{Escape}')

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(field)
  })

  // Catches the Escape listener running while the menu is closed: every
  // Escape on the page (the chat, the project window) would pull focus up
  // to the hamburger button.
  it('Escape with the menu closed leaves focus where it is', async () => {
    const user = userEvent.setup()
    const { container } = render(<Nav />)
    const work = within(container.querySelector('ul.nav-links')).getByRole('link', { name: 'WORK' })
    work.focus()

    await user.keyboard('{Escape}')

    expect(document.activeElement).toBe(work)
    expect(screen.getByRole('button', { name: 'Toggle navigation menu' }).getAttribute('aria-expanded')).toBe('false')
  })

  // Catches the scoreboard being dropped from the nav (it has no other home).
  it('shows the projects-explored scoreboard inside the nav', () => {
    render(<Nav />)

    const nav = document.getElementById('main-nav')
    expect(nav.textContent).toContain('PROJECTS EXPLORED')
    expect(nav.querySelectorAll('.hud-seg')).toHaveLength(10)
  })

  // Checked with the menu open: closed, its links sit under aria-hidden and
  // only CSS (display: none, which jsdom does not apply) keeps them unfocusable.
  it('has no axe violations with the mobile menu open', async () => {
    const { container } = render(<Nav />)
    await userEvent.click(screen.getByRole('button', { name: 'Toggle navigation menu' }))

    expect(await axeViolations(container)).toEqual([])
  })
})

/* The logo easter egg: five quick clicks on the logo open the secret
   terminal. The click count and the terminal live in lib/secrets.js at
   module level with no reset, so each test imports Nav and the store afresh
   (vi.resetModules). Clicks come from user-event in real time, a few
   milliseconds apart, well inside the 3-second window, except where a test
   sets the clock itself; the timing rules are covered in
   tests/lib/secrets.test.js. */
describe('Nav logo easter egg', () => {
  let FreshNav
  let secrets

  beforeEach(async () => {
    vi.resetModules()
    ;[{ default: FreshNav }, secrets] = await Promise.all([
      import('../../src/components/Nav.jsx'),
      import('../../src/lib/secrets.js'),
    ])
  })
  afterEach(() => vi.restoreAllMocks())

  const logo = () => screen.getByRole('link', { name: /back to top/i })

  async function clickLogo(times) {
    const user = userEvent.setup()
    const state = renderHook(() => secrets.useSecrets()).result
    render(<FreshNav />)
    for (let i = 0; i < times; i += 1) await user.click(logo())
    return state
  }

  // Catches the logo never reporting its clicks to the store.
  it('five quick clicks on the logo open the secret terminal', async () => {
    const state = await clickLogo(5)

    expect(state.current.terminalOpen).toBe(true)
  })

  // Catches the logo opening the terminal on an ordinary click or two (it is
  // also the "back to top" link people click on purpose).
  it('four quick clicks do not', async () => {
    const state = await clickLogo(4)

    expect(state.current.terminalOpen).toBe(false)
  })

  // fireEvent returns false when the handler called preventDefault. Catches
  // every logo click being held back (the logo stops working as a "back to
  // top" link) or the opening click following the link (the jump to #hero
  // takes focus away from the terminal's command box).
  it('ordinary logo clicks follow the link; only the click that opens the terminal is held back', () => {
    render(<FreshNav />)

    const followed = [1, 2, 3, 4, 5].map(() => fireEvent.click(logo()))

    expect(followed).toEqual([true, true, true, true, false])
  })

  // Catches the nav passing a fixed time (or none) to the click counter, so
  // five slow clicks a second apart would still count as quick.
  it('five clicks spread over four seconds do not open the terminal', () => {
    let now = 50_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const state = renderHook(() => secrets.useSecrets()).result
    render(<FreshNav />)

    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(logo())
      now += 1000
    }

    expect(state.current.terminalOpen).toBe(false)
  })
})
