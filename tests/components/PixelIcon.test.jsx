/* PixelIcon: the small pixel glyphs (play, down, up, star, chat) that stand
   in for characters like ▶ and ▼. They sit inside links, buttons and the
   quote box beside real text, so they must never add to what a
   screen reader announces or take a Tab stop. A name with no shape renders
   nothing rather than crashing the page. */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import PixelIcon from '../../src/components/PixelIcon.jsx'

describe('PixelIcon', () => {
  // Catches a dropped aria-hidden / focusable="false". Every shape shares one
  // <svg> element, so one shape is enough.
  it('draws a known shape as one hidden, unfocusable SVG', () => {
    const { container } = render(<PixelIcon name="play" />)

    const svgs = container.querySelectorAll('svg')
    expect(svgs).toHaveLength(1)
    expect(svgs[0].getAttribute('aria-hidden')).toBe('true')
    expect(svgs[0].getAttribute('focusable')).toBe('false')
    expect(svgs[0].querySelectorAll('rect').length).toBeGreaterThan(0)
  })

  // Catches a removed guard: SHAPES[name].width would throw and blank the page.
  it('renders nothing for a name it has no shape for', () => {
    const { container } = render(<PixelIcon name="sideways" />)

    expect(container.innerHTML).toBe('')
  })
})
