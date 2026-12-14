/* Achievement: the banner shown once every project has been explored. It
   waits until the project modal is closed, links the resume from the profile
   (data/bio.js, swapped for the fixture to prove it is read, not typed in),
   and offers Reset and Close. Confetti is decoration: hidden from screen
   readers and absent under reduced motion.

   Confetti pieces are found by a class name containing "confetti". */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Achievement from '../../src/components/Achievement.jsx'
import { closeProject, openProject, resetProgress, useProgress } from '../../src/lib/progress.js'
import { axeViolations } from '../helpers/axe.js'
import { stubMatchMedia } from '../helpers/matchMedia.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))

const ALL_IDS = [
  'clarity', 'civic', 'pullup', 'apt',
  'rooted', 'stress-test', 'stock-intraday', 'ugrep', 'world-cup', 'access-control',
]
const TITLE = /ACHIEVEMENT UNLOCKED/

function completeAndClose() {
  act(() => {
    ALL_IDS.forEach(openProject)
    closeProject()
  })
}

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})
afterEach(() => vi.unstubAllGlobals())

describe('Achievement', () => {
  // Catches the banner stacking on top of the last project's modal.
  // The status region must already be on the page before its text arrives,
  // or screen readers never announce the banner.
  it('appears, and is announced, only after the bonus unlocks and the open project is closed', () => {
    render(<Achievement />)
    const status = screen.getByRole('status')
    expect(document.body.textContent).toBe('')

    act(() => ALL_IDS.forEach(openProject))
    expect(document.body.textContent).toBe('')

    act(() => closeProject())
    expect(screen.getByRole('heading', { name: TITLE })).toBeTruthy()
    expect(status.textContent).toBe('Achievement unlocked: all 10 projects explored.')
  })

  it("congratulates the visitor and links the profile's resume in a new tab", () => {
    render(<Achievement />)
    completeAndClose()

    expect(screen.getByText(/You['’]ve seen everything\. You now know more than my recruiter does\./)).toBeTruthy()
    const resume = screen.getByRole('link', { name: /grab my resume/i })
    expect(resume.getAttribute('href')).toBe('/files/test-resume.pdf')
    expect(resume.getAttribute('target')).toBe('_blank')
    expect(resume.getAttribute('rel')).toMatch(/\bnoopener\b/)
    expect(resume.getAttribute('rel')).toMatch(/\bnoreferrer\b/)
  })

  it('Reset clears all progress and hides the banner', async () => {
    const store = renderHook(() => useProgress())
    render(<Achievement />)
    completeAndClose()

    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))

    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull()
    expect(store.result.current.count).toBe(0)
  })

  it('Close hides the banner and keeps the progress', async () => {
    const store = renderHook(() => useProgress())
    render(<Achievement />)
    completeAndClose()

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull()
    expect(store.result.current.count).toBe(10)
  })

  it('keeps the confetti hidden from screen readers', () => {
    stubMatchMedia({ reducedMotion: false })
    render(<Achievement />)
    completeAndClose()

    const confetti = [...document.body.querySelectorAll('[class*="confetti"]')]
    expect(confetti.length).toBeGreaterThan(0)
    expect(confetti.filter((el) => !el.closest('[aria-hidden="true"]'))).toEqual([])
  })

  it('renders no confetti when the visitor prefers reduced motion', () => {
    stubMatchMedia({ reducedMotion: true })
    render(<Achievement />)
    completeAndClose()

    expect(screen.getByRole('heading', { name: TITLE })).toBeTruthy()
    expect(document.body.querySelectorAll('[class*="confetti"]')).toHaveLength(0)
  })

  it('has no axe violations while shown', async () => {
    render(<Achievement />)
    completeAndClose()

    // document.body, not the render container, in case the banner is portalled.
    expect(await axeViolations(document.body)).toEqual([])
  })
})

/* Escape closes the banner only when it was pressed in the banner or with
   nothing focused: the chat and the forms have their own use for it. */
describe('Achievement and the Escape key', () => {
  const heading = () => screen.queryByRole('heading', { name: TITLE })

  // Catches Escape no longer closing the banner from its own buttons.
  it('closes on Escape pressed inside the banner', () => {
    render(<Achievement />)
    completeAndClose()

    fireEvent.keyDown(screen.getByRole('button', { name: 'Close' }), { key: 'Escape' })

    expect(heading()).toBeNull()
  })

  // Catches the "nothing focused" case being dropped: focus falls back to
  // the page body when the visitor clicks on empty space.
  it('closes on Escape pressed with nothing focused (the page body)', () => {
    render(<Achievement />)
    completeAndClose()

    fireEvent.keyDown(document.body, { key: 'Escape' })

    expect(heading()).toBeNull()
  })

  // Catches the old document-wide Escape: closing the full-screen chat with
  // Escape also threw away the banner the visitor had not read yet.
  it('stays open on Escape pressed in a field elsewhere on the page', () => {
    render(
      <>
        <input aria-label="Ask a question" />
        <Achievement />
      </>
    )
    completeAndClose()

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Ask a question' }), { key: 'Escape' })

    expect(heading()).not.toBeNull()
  })

  // Catches the marker being dropped: the full-screen chat would then make
  // the banner inert (see usePageInert), and it could not be closed.
  it('marks the banner data-overlay, so a full-screen panel leaves it usable', () => {
    render(<Achievement />)
    completeAndClose()

    expect(heading().closest('section').hasAttribute('data-overlay')).toBe(true)
  })
})

/* The banner and the easter eggs (lib/secrets.js). That store is module
   state with no reset, and "found" is read from localStorage on load, so each
   test imports Achievement, progress and secrets afresh (vi.resetModules)
   after the outer beforeEach has emptied localStorage. */
describe('Achievement and the easter eggs', () => {
  let FreshAchievement
  let progress
  let secrets

  beforeEach(async () => {
    vi.resetModules()
    ;[{ default: FreshAchievement }, progress, secrets] = await Promise.all([
      import('../../src/components/Achievement.jsx'),
      import('../../src/lib/progress.js'),
      import('../../src/lib/secrets.js'),
    ])
  })

  function finishAndClose() {
    act(() => {
      ALL_IDS.forEach(progress.openProject)
      progress.closeProject()
    })
  }

  const banner = () => screen.getByRole('heading', { name: TITLE }).closest('section')

  // Catches the line showing for everyone (it would be a lie) and its
  // absence being only an accident of the order the tests run in.
  it('does not mention a secret when none was found', () => {
    render(<FreshAchievement />)

    finishAndClose()

    expect(banner().textContent).not.toMatch(/found a secret/i)
  })

  // Catches the banner not reading the secrets store.
  it('adds "…and you found a secret." when a secret was found', () => {
    act(() => secrets.driveBy())
    render(<FreshAchievement />)

    finishAndClose()

    expect(banner().textContent).toMatch(/and you found a secret/i)
  })

  // The banner itself is not a live region. Catches screen-reader users
  // hearing the achievement without the line sighted visitors see.
  it('announces the find too: the status reads "... explored. And you found a secret."', () => {
    act(() => secrets.driveBy())
    render(<FreshAchievement />)

    finishAndClose()

    expect(screen.getByRole('status').textContent).toBe(
      'Achievement unlocked: all 10 projects explored. And you found a secret.'
    )
  })

  // Catches the banner (which takes focus) popping up over the secret
  // terminal, e.g. after "open" there explores the last project.
  it('waits while the secret terminal is open, and appears once it closes', () => {
    render(<FreshAchievement />)
    act(() => secrets.openTerminal())

    finishAndClose()
    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull()

    act(() => secrets.closeTerminal())
    expect(screen.getByRole('heading', { name: TITLE })).toBeTruthy()
  })
})
