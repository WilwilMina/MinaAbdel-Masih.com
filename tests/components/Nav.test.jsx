/* R11, R12 — navigation ARIA.

   The scroll-spy uses IntersectionObserver, which jsdom lacks: the stub keeps
   the callback so a test can report a section as in view. The mobile menu is
   aria-hidden while closed, so its links are found with { hidden: true }. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Nav from '../../src/components/Nav.jsx'

const SECTION_IDS = ['hero', 'about', 'projects', 'contact']
let reportIntersections

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        reportIntersections = callback
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  SECTION_IDS.forEach((id) => document.getElementById(id)?.remove())
})

describe('Nav', () => {
  it('R11: marks the in-view section\'s links (desktop and mobile) with aria-current="location", and no others', () => {
    SECTION_IDS.forEach((id) => {
      const section = document.createElement('section')
      section.id = id
      document.body.appendChild(section)
    })
    render(<Nav />)

    act(() => reportIntersections([{ isIntersecting: true, target: document.getElementById('about') }]))

    const about = screen.getAllByRole('link', { name: 'About', hidden: true })
    expect(about).toHaveLength(2)
    about.forEach((link) => expect(link.getAttribute('aria-current')).toBe('location'))
    for (const name of ['Home', 'Projects', 'Contact']) {
      screen
        .getAllByRole('link', { name, hidden: true })
        .forEach((link) => expect(link.hasAttribute('aria-current')).toBe(false))
    }
  })

  it('R12: the hamburger names the mobile menu it opens via aria-controls', async () => {
    render(<Nav />)
    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' })

    const menu = document.getElementById(toggle.getAttribute('aria-controls'))
    expect(menu).not.toBeNull()
    expect(menu.getAttribute('aria-hidden')).toBe('true')

    await userEvent.click(toggle)

    expect(menu.getAttribute('aria-hidden')).toBe('false')
  })
})
