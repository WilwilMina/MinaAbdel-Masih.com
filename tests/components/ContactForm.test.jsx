/* Once "Contact Me" is clicked, every contact detail shown comes from the
   profile (data/bio.js). Submitting the form is not exercised here — these
   tests never touch the Google Apps Script endpoint. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ContactForm from '../../src/components/ContactForm.jsx'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))

const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href')

describe('ContactForm — revealed contact details', () => {
  beforeEach(() => {
    render(<ContactForm />)
    fireEvent.click(screen.getByRole('button', { name: 'Contact Me' }))
  })

  it("shows the profile's email as a mailto link", () => {
    expect(hrefOf('person@test.example')).toBe('mailto:person@test.example')
  })

  it("shows the profile's phone as a tel link with the digits only", () => {
    expect(hrefOf('555-010-0199')).toBe('tel:5550100199')
  })

  it("links to the profile's LinkedIn", () => {
    expect(hrefOf('LinkedIn')).toBe('https://linkedin.example/in/test-person')
  })

  it("links to the profile's GitHub", () => {
    expect(hrefOf('GitHub')).toBe('https://github.example/test-person')
  })

  it("offers the profile's resume as a download", () => {
    const link = screen.getByRole('link', { name: 'Download Resume' })
    expect(link.getAttribute('href')).toBe('/files/test-resume.pdf')
    expect(link.hasAttribute('download')).toBe(true)
  })
})
