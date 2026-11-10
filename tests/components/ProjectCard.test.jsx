/* ProjectCard takes one `project` and decides for itself what the top-right
   corner offers: a GitHub link, a lock pointing at Contact, or a disabled
   "coming soon" placeholder. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ProjectCard from '../../src/components/ProjectCard.jsx'

const base = {
  id: 'demo',
  title: 'Demo Project',
  desc: 'Does a demo thing.',
  image: '/pics/demo.png',
  alt: 'Demo screenshot',
  tags: ['Go', 'SQLite'],
}

describe('ProjectCard', () => {
  it('links a public project to its GitHub repository', () => {
    render(<ProjectCard project={{ ...base, github: 'https://github.com/someone/demo' }} />)

    const link = screen.getByRole('link', { name: 'View Demo Project on GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/someone/demo')
  })

  it('points a private project at Contact instead of GitHub', () => {
    render(
      <ProjectCard
        project={{ ...base, locked: true, github: 'https://github.com/someone/secret' }}
      />
    )

    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['#contact', '#contact'])
    expect(screen.getByText('Source available on request')).toBeTruthy()
  })

  it('shows a disabled placeholder, not a link, for an unpublished project', () => {
    render(<ProjectCard project={{ ...base, github: '#' }} />)

    expect(screen.getByLabelText('Repository coming soon')).toBeTruthy()
    expect(screen.queryAllByRole('link')).toEqual([])
  })

  it('renders the title, description and every tag', () => {
    render(<ProjectCard project={{ ...base, github: '#' }} />)

    expect(screen.getByRole('heading', { name: 'Demo Project' })).toBeTruthy()
    expect(screen.getByText('Does a demo thing.')).toBeTruthy()
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Go', 'SQLite'])
  })
})
