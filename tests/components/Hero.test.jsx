/* Hero's outbound links come from the profile (data/bio.js), not from URLs
   typed into the component. */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Hero from '../../src/components/Hero.jsx'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))

const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href')

describe('Hero', () => {
  it("links to the profile's LinkedIn", () => {
    render(<Hero />)
    expect(hrefOf('LinkedIn')).toBe('https://linkedin.example/in/test-person')
  })

  it("links to the profile's GitHub", () => {
    render(<Hero />)
    expect(hrefOf('GitHub')).toBe('https://github.example/test-person')
  })

  it("opens the profile's resume from the Resume button", () => {
    render(<Hero />)
    expect(hrefOf('Resume')).toBe('/files/test-resume.pdf')
  })
})
