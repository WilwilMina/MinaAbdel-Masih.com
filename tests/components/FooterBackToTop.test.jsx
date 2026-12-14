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

/* Focus goes up with the page, to the nav's logo link. The nav is not
   rendered here: a stand-in with the same class takes its place. */
describe('Footer back-to-top and keyboard focus', () => {
  // Catches focus staying on the footer button: the next Tab would carry on
  // from the bottom of the page the visitor just left. preventScroll keeps
  // the focus from cutting the smooth scroll short with an instant jump.
  it('moves focus to the nav logo link without a second scroll', async () => {
    render(
      <>
        <a className="nav-logo-link" href="#hero">MINA.EXE</a>
        <Footer />
      </>
    )
    const logo = screen.getByRole('link', { name: 'MINA.EXE' })
    const focus = vi.spyOn(logo, 'focus')

    await userEvent.click(screen.getByRole('button', { name: 'Back to top' }))

    expect(document.activeElement).toBe(logo)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  // Catches the button throwing when there is no nav logo (a page without
  // the nav, or a renamed class): the scroll would still run, but the error
  // would land in the console of every visitor who clicks it.
  it('still scrolls to the top, without an error, when there is no logo link', async () => {
    const errors = []
    const onError = (event) => errors.push(event.error)
    window.addEventListener('error', onError)
    render(<Footer />)

    try {
      await userEvent.click(screen.getByRole('button', { name: 'Back to top' }))
    } finally {
      window.removeEventListener('error', onError)
    }

    expect(errors).toEqual([])
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })
})
