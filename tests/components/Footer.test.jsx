/* The footer's email link comes from the profile (data/bio.js). */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Footer from '../../src/components/Footer.jsx'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))

describe('Footer', () => {
  it("shows the profile's email as a mailto link", () => {
    render(<Footer />)

    const link = screen.getByRole('link', { name: 'person@test.example' })
    expect(link.getAttribute('href')).toBe('mailto:person@test.example')
  })
})
