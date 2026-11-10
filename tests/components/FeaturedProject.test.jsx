/* The featured (Tier 1) row offers the same three outcomes as a card. The
   private case matters most: without it, promoting a course project to a
   featured slot would show a dead "coming soon" GitHub button. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FeaturedProject } from '../../src/components/ProjectsSection.jsx'

const base = {
  id: 'demo',
  kicker: 'Demo Kicker',
  title: 'Demo Project',
  desc: 'Does a demo thing.',
  image: '/pics/demo.png',
  alt: 'Demo screenshot',
  tags: ['Go', 'SQLite'],
}

describe('FeaturedProject', () => {
  it('links a public project to its GitHub repository', () => {
    render(<FeaturedProject project={{ ...base, github: 'https://github.com/someone/demo' }} />)

    const link = screen.getByRole('link', { name: 'View Demo Project on GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/someone/demo')
  })

  it('points a private project at Contact instead of a dead GitHub button', () => {
    render(<FeaturedProject project={{ ...base, locked: true }} />)

    const link = screen.getByRole('link', {
      name: 'Demo Project — source available on request, get in touch',
    })
    expect(link.getAttribute('href')).toBe('#contact')
    expect(screen.queryByLabelText('Repository coming soon')).toBeNull()
  })

  it('shows a disabled placeholder, not a link, for an unpublished project', () => {
    render(<FeaturedProject project={{ ...base, github: '#' }} />)

    expect(screen.getByLabelText('Repository coming soon')).toBeTruthy()
    expect(screen.queryAllByRole('link')).toEqual([])
  })
})
