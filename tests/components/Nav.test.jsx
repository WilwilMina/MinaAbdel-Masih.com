/* R11, R12 — navigation: the MINA.EXE home link, the four section links,
   scroll-spy, the hamburger menu and the projects-explored scoreboard
   (ScoreHud has its own file; its axe check runs here, inside the nav).

   The scroll-spy uses IntersectionObserver, which jsdom lacks: the stub keeps
   the callback so a test can report a section as in view, and records what
   was observed so a test cannot report a section the nav never watches. The
   mobile menu is aria-hidden while closed, so its links are found with
   { hidden: true }. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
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
