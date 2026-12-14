/* SkillIcon: the nine inline-SVG glyphs on the skill pills, in place of the
   Font Awesome font. A pill shows the icon beside the skill's visible name,
   so the icon must add nothing for a screen reader and take no Tab stop. A
   name with no glyph renders nothing rather than crashing the page.

   The nine names are typed out here, not read from SKILL_ICONS, so a glyph
   dropped from the component shows up as a failure instead of quietly
   shrinking the loop. */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import SkillIcon, { SKILL_ICONS } from '../../src/components/SkillIcon.jsx'

const NAMES = ['java', 'python', 'c', 'js', 'react', 'leaf', 'cube', 'git', 'terminal']

/* The single <svg> a name renders, or a failed assertion. */
const svgFor = (name) => {
  const { container, unmount } = render(<SkillIcon name={name} />)
  const svgs = container.querySelectorAll('svg')
  expect(svgs, `"${name}" renders one <svg>`).toHaveLength(1)
  const svg = svgs[0].cloneNode(true)
  unmount()
  return svg
}

describe('SkillIcon', () => {
  // Catches a glyph missing for one skill (its pill would show a bare label)
  // or a stray extra name that no skill uses.
  it('offers exactly the nine skill glyphs', () => {
    expect(Object.keys(SKILL_ICONS).sort()).toEqual([...NAMES].sort())
  })

  // Catches a dropped aria-hidden / focusable="false", a missing viewBox
  // (the glyph would not scale to the pill's font size), or a glyph with no
  // drawing in it.
  it('draws every glyph as one hidden, unfocusable, scalable SVG with a path', () => {
    for (const name of NAMES) {
      const svg = svgFor(name)

      expect(svg.getAttribute('aria-hidden'), name).toBe('true')
      expect(svg.getAttribute('focusable'), name).toBe('false')
      expect(svg.getAttribute('viewBox') ?? '', name).not.toBe('')
      const paths = [...svg.querySelectorAll('path')]
      expect(paths.length, `${name} has a <path>`).toBeGreaterThan(0)
      expect(paths.every((p) => (p.getAttribute('d') ?? '').trim() !== ''), `${name} paths have a d`).toBe(true)
    }
  })

  // Catches one path copied into every entry: nine pills with the same mark.
  it('gives each of the nine names its own drawing', () => {
    const drawings = NAMES.map((name) =>
      [...svgFor(name).querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ')
    )

    expect(new Set(drawings).size).toBe(9)
  })

  // Catches a removed guard. An old Font Awesome class string left in the
  // data, a missing icon field, or a name inherited from Object.prototype
  // must render nothing, not throw and blank the page.
  it('renders nothing for a name it has no glyph for', () => {
    for (const name of ['fa-brands fa-java', 'Java', undefined, 'toString']) {
      const { container, unmount } = render(<SkillIcon name={name} />)

      expect(container.innerHTML, String(name)).toBe('')
      unmount()
    }
  })
})
