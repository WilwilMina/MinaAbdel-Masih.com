/* Logo: the pixel-art mark drawn inline. It sits beside the visible MINA.EXE
   wordmark, so it is decoration and stays hidden from screen readers. */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import Logo from '../../src/components/Logo.jsx'

describe('Logo', () => {
  it('draws one hidden, crisp-edged 16x13 SVG made only of rects, not an image file', () => {
    const { container } = render(<Logo />)

    const svgs = container.querySelectorAll('svg')
    expect(svgs).toHaveLength(1)
    const svg = svgs[0]
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('viewBox')).toBe('0 0 16 13')
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges')
    const shapes = [...svg.children].map((el) => el.tagName.toLowerCase())
    expect(shapes.length).toBeGreaterThan(0)
    expect(shapes.filter((tag) => tag !== 'rect')).toEqual([])
    expect(container.querySelector('img')).toBeNull()
  })

  // Catches a pixel-art row typed one character too long, or a letter moved
  // off the grid: the browser would silently clip it.
  it('keeps every pixel inside the 16x13 grid', () => {
    const { container } = render(<Logo />)

    const outside = [...container.querySelectorAll('rect')]
      .map((r) => ['x', 'y', 'width', 'height'].map((a) => Number(r.getAttribute(a))))
      .filter(([x, y, w, h]) => !(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 16 && y + h <= 13))
    expect(outside).toEqual([])
  })
})
