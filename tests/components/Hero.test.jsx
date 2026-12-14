/* Hero: the name, the player-card copy from data/hero.js, the "currently"
   line from data/now.js, and three outbound links from the profile
   (data/bio.js) rather than URLs typed into the component.

   bio.js and now.js are swapped for fakes: bio to prove the links are read
   from the profile, now.js because it is a status line Mina updates often and
   should not break this file each time. hero.js is the approved copy, so it is
   checked against hand-typed values. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Hero from '../../src/components/Hero.jsx'
import { axeViolations } from '../helpers/axe.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/data/now.js', () => ({
  now: { building: 'a fixture app', learning: 'test internals', updated: 'Jan 2099' },
}))

const heroText = () => document.getElementById('hero').textContent.replace(/\s+/g, ' ')
const relOf = (link) => (link.getAttribute('rel') ?? '').split(/\s+/)

describe('Hero', () => {
  it('shows the name as the only h1, with no trailing period', () => {
    render(<Hero />)

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    // The fixture profile's name: the heading reads it from data/bio.js.
    expect(headings[0].textContent.trim()).toBe('Test Person')
  })

  it('keeps everything after the first name together, so the name only wraps at the first space', () => {
    render(<Hero />)

    const keep = screen.getByRole('heading', { level: 1 }).querySelector('.hero-name-keep')
    expect(keep.textContent).toBe('Person')
  })

  it('gives the rank a spoken form for screen readers and hides the shorthand from them', () => {
    render(<Hero />)

    const rank = screen.getByText('RANK').nextElementSibling
    expect(rank.querySelector('[aria-hidden="true"]').textContent).toBe('#1 / 7,793')
    expect(rank.querySelector('.visually-hidden').textContent).toBe('Number 1 of 7,793')
  })

  it('shows the player label and the intro from the hero copy', () => {
    render(<Hero />)

    expect(heroText()).toContain('PLAYER 1 · RALEIGH, NC · SEEKING SUMMER 2027 INTERNSHIP')
    expect(heroText()).toContain(
      "CS junior at NC State with a Business minor. I build real-time systems, 3D in the browser, and Java backends, and I've spent four years at a pharmacy counter learning to explain things clearly."
    )
  })

  it('shows all four stats, each label with its value', () => {
    render(<Hero />)

    for (const [label, value] of [
      ['GPA', '4.0'],
      ['RANK', '#1 / 7,793'],
      ['XP', '4 YRS WALGREENS'],
      ['CLASS', 'FULL-STACK'],
    ]) {
      expect(heroText()).toContain(label)
      expect(heroText()).toContain(value)
    }
  })

  // Catches a label shown against the wrong value, or a stat rendered outside
  // the list (a <dl> only pairs dt with the dd that follows it).
  it('pairs each stat label with its own value in a description list', () => {
    render(<Hero />)

    // What is shown: a value with a spoken form keeps that in a hidden span.
    const shown = (dd) => (dd.querySelector('[aria-hidden="true"]') ?? dd).textContent.trim()
    const pairs = screen.getAllByRole('term').map((term) => [
      term.textContent.trim(),
      term.nextElementSibling?.tagName === 'DD' ? shown(term.nextElementSibling) : null,
    ])
    expect(pairs).toEqual([
      ['GPA', '4.0'],
      ['RANK', '#1 / 7,793'],
      ['XP', '4 YRS WALGREENS'],
      ['CLASS', 'FULL-STACK'],
    ])
  })

  it('shows what Mina is building and learning, and when that was last updated, from now.js', () => {
    render(<Hero />)

    expect(heroText()).toContain('Building: a fixture app')
    expect(heroText()).toContain('Learning: test internals')
    expect(heroText()).toContain('Last updated: Jan 2099')
  })

  it("opens the profile's resume in a new tab, without opener or referrer", () => {
    render(<Hero />)

    const link = screen.getByRole('link', { name: /resume/i })
    expect(link.getAttribute('href')).toBe('/files/test-resume.pdf')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(relOf(link)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
  })

  it.each([
    [/github/i, 'https://github.example/test-person'],
    [/linkedin/i, 'https://linkedin.example/in/test-person'],
  ])("links %s to the profile's URL in a new tab, without opener or referrer", (name, href) => {
    render(<Hero />)

    const link = screen.getByRole('link', { name })
    expect(link.getAttribute('href')).toBe(href)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(relOf(link)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
  })

  it('no longer shows the old AI Focus / SWE / Full-Stack chips', () => {
    render(<Hero />)

    for (const chip of ['AI Focus', 'SWE', 'Full-Stack']) {
      expect(screen.queryByText(chip)).toBeNull()
    }
  })

  it('uses no Font Awesome icons', () => {
    const { container } = render(<Hero />)

    expect(container.querySelector('i')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(<Hero />)

    expect(await axeViolations(container)).toEqual([])
  })
})
