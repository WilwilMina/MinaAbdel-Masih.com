/* The footer: a "CONTINUE?" sign-off, the four section links (the same list
   the nav reads from data/nav.js), the build note, the copyright and the
   back-to-top button. FooterBackToTop.test.jsx covers that button's motion. */
import { describe, expect, it } from 'vitest'
import { render, within } from '@testing-library/react'
import Footer from '../../src/components/Footer.jsx'
import { axeViolations } from '../helpers/axe.js'

const LINKS = [
  ['WORK', '#projects'],
  ['SKILLS', '#skills'],
  ['ABOUT', '#about'],
  ['CONTACT', '#contact'],
]

describe('Footer', () => {
  // Catches the section links drifting from the nav's, the old logo, icons,
  // email link or tagline coming back, or an unlabelled second nav landmark.
  it('shows CONTINUE?, the four section links in a Footer nav, the build note, the copyright and back-to-top, and nothing from the old footer', async () => {
    const { container } = render(<Footer />)
    const footer = container.querySelector('footer#footer')

    expect(footer.textContent).toContain('CONTINUE?')
    const nav = within(footer).getByRole('navigation', { name: 'Footer' })
    expect(within(nav).getAllByRole('link').map((a) => [a.textContent.trim(), a.getAttribute('href')])).toEqual(LINKS)
    expect(footer.textContent).toContain('This site: React + Vite, hand-tuned')
    expect(footer.textContent).toContain(`© ${new Date().getFullYear()} Mina Abdel-Masih`)
    expect(within(footer).getByRole('button', { name: 'Back to top' })).toBeTruthy()
    expect(footer.querySelector('img, i, a[href^="mailto:"]')).toBeNull()
    expect(footer.textContent).not.toContain('AI & Software Engineering')
    expect(await axeViolations(container)).toEqual([])
  })
})
