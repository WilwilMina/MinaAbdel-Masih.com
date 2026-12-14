/* The whole page, with every real section, uses no icon font. Font Awesome
   is gone from the build, so any leftover <i class="fa-..."> would render as
   an empty box or nothing at all.

   Unlike tests/components/App.test.jsx, nothing here is replaced by a
   marker: the point is to see every component's real output. jsdom lacks
   matchMedia and IntersectionObserver, so both are stubbed: a 375px window
   with reduced motion keeps the skills section on its pills (where the icons
   are) and never requests the 3D chunk. The chunk is mocked anyway so a
   change to that gate cannot pull WebGL into jsdom. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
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
})
