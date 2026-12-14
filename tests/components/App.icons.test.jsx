/* The whole page, with every real section: it uses no icon font (Font
   Awesome is gone from the build, so any leftover <i class="fa-..."> would
   render as an empty box or nothing at all), and its first Tab stop is the
   "Skip to content" link.

   Unlike tests/components/App.test.jsx, nothing here is replaced by a
   marker: the point is to see every component's real output. jsdom lacks
   matchMedia and IntersectionObserver, so both are stubbed: a 375px window
   with reduced motion keeps the skills section on its pills (where the icons
   are) and never requests the 3D chunk. The chunk is mocked anyway so a
   change to that gate cannot pull WebGL into jsdom. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { stubMatchMedia } from '../helpers/matchMedia.js'
import App from '../../src/App.jsx'

vi.mock('../../src/components/canvas/SkillsCanvas.jsx', () => ({ default: () => null }))

class QuietObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('App — whole page', () => {
  // Catches an icon left on the old font anywhere on the page: the skill
  // pills, or one added later to the hero, contact, footer or chat.
  it('renders no Font Awesome class and no <i> element anywhere', async () => {
    stubMatchMedia({ reducedMotion: true, width: 375 })
    vi.stubGlobal('IntersectionObserver', QuietObserver)

    const { container } = render(<App />)
    await act(async () => {}) // let mount effects settle

    // Precondition: the pills (the last place the font was used) are drawn.
    expect(container.querySelectorAll('#skills .skill-pill')).toHaveLength(9)
    const fontAwesome = [...container.querySelectorAll('[class*="fa-"]')].map((el) => el.getAttribute('class'))
    expect(fontAwesome).toEqual([])
    expect(container.querySelectorAll('i')).toHaveLength(0)
  })

  // Catches the skip link being moved after the nav (a keyboard user would
  // tab through every nav link before reaching it), or pointing at an id
  // that no longer exists (it would go nowhere).
  it('starts the Tab order with a "Skip to content" link to #main, and #main is the page main', async () => {
    stubMatchMedia({ reducedMotion: true, width: 375 })
    vi.stubGlobal('IntersectionObserver', QuietObserver)

    const { container } = render(<App />)
    await act(async () => {})

    const focusable = container.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(focusable[0]).toBe(skip)
    expect(skip.getAttribute('href')).toBe('#main')
    expect(document.getElementById('main')?.tagName).toBe('MAIN')
  })
})
