/* ExternalLink: a new-tab link, the same everywhere it is used (Hero,
   ContactLinks, Achievement). Those components' tests check target and rel
   on their real links; this file checks what they cannot see from their
   regex queries: the exact name a screen reader announces, that the
   "(opens in a new tab)" note stays off screen, and that a button-style
   class reaches the link. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ExternalLink from '../../src/components/ExternalLink.jsx'
import { axeViolations } from '../helpers/axe.js'

const HREF = 'https://example.test/profile'

describe('ExternalLink', () => {
  // Catches the note dropped (screen-reader users get no warning before a
  // new tab opens) or put before the link text (every link would be
  // announced "(opens in a new tab) ..." first).
  it('is announced as its own text followed by "(opens in a new tab)"', () => {
    render(<ExternalLink href={HREF}>GitHub profile</ExternalLink>)

    expect(screen.getByRole('link', { name: 'GitHub profile (opens in a new tab)' })).toBeTruthy()
  })

  // Catches the note losing its visually-hidden wrapper and showing up as
  // visible text after every link and button.
  it('keeps the "(opens in a new tab)" note off screen', () => {
    render(<ExternalLink href={HREF}>GitHub profile</ExternalLink>)

    const note = screen.getByText('(opens in a new tab)', { exact: false })
    expect(note.closest('.visually-hidden')).not.toBeNull()
  })

  // Catches className not forwarded: the hero's resume button would render
  // as a plain text link.
  it('passes className through to the link', () => {
    render(
      <ExternalLink href={HREF} className="btn btn-primary">
        Resume
      </ExternalLink>
    )

    expect(screen.getByRole('link', { name: /Resume/ }).getAttribute('class')).toBe('btn btn-primary')
  })

  it('has no axe violations', async () => {
    const { container } = render(<ExternalLink href={HREF}>GitHub profile</ExternalLink>)

    expect(await axeViolations(container)).toEqual([])
  })
})
