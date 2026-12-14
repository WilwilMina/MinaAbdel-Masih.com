/* R4 — the back-to-top button jumps instead of gliding under reduced motion.
   (Footer.test.jsx covers the footer's content; this file covers motion only.) */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Footer from '../../src/components/Footer.jsx'
import { stubMatchMedia } from '../helpers/matchMedia.js'

let scrollTo

beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Footer back-to-top', () => {
  it("R4: scrolls with behavior 'auto' under reduced motion", async () => {
    stubMatchMedia({ reducedMotion: true })
    render(<Footer />)

    await userEvent.click(screen.getByRole('button', { name: 'Back to top' }))

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0, behavior: 'auto' }))
  })

  // Passes today on purpose: guards against the condition being inverted.
  it("R4: scrolls with behavior 'smooth' otherwise", async () => {
    stubMatchMedia({ reducedMotion: false })
    render(<Footer />)

    await userEvent.click(screen.getByRole('button', { name: 'Back to top' }))

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0, behavior: 'smooth' }))
  })
})
