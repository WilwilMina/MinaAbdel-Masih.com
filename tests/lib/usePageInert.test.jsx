/* usePageInert(ref, active): while `active`, every neighbour of the panel
   is made inert, so a keyboard or screen-reader user cannot land on the page
   hidden behind a full-screen panel. Pop-up <dialog>s, anything marked
   data-overlay (the achievement banner) and role="status" regions are left
   alone, and so is the panel itself.

   The harness renders a page of neighbours with the panel among them. The
   panel is its own component so a test can unmount it while the page stays.
   jsdom does not implement `inert`, so the hook's `el.inert = true` is read
   back as a plain property: true means inert, anything else means usable. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { usePageInert } from '../../src/lib/usePageInert.js'

function Panel({ active }) {
  const ref = useRef(null)
  usePageInert(ref, active)
  return <div data-testid="panel" ref={ref} />
}

function Page({ active, showPanel = true }) {
  return (
    <>
      <nav data-testid="nav" />
      <main data-testid="main" />
      <dialog data-testid="dialog" />
      <div role="status" data-testid="status" />
      <section data-overlay data-testid="overlay" />
      {showPanel && <Panel active={active} />}
    </>
  )
}

const isInert = (testId) => screen.getByTestId(testId).inert === true

describe('usePageInert', () => {
  // Catches the page behind a full-screen chat staying in the Tab order.
  it('makes the rest of the page inert while active', () => {
    render(<Page active />)

    expect([isInert('nav'), isInert('main')]).toEqual([true, true])
  })

  // Catches the hook ignoring `active`: on a desktop, where the chat is a
  // small corner window, the whole page would stop responding.
  it('leaves the page alone while not active', () => {
    render(<Page active={false} />)

    expect([isInert('nav'), isInert('main')]).toEqual([false, false])
  })

  // Catches the filter losing a clause: an inert panel cannot be typed in,
  // an inert dialog (the project window) cannot be used, an inert overlay
  // (the achievement banner, drawn above the full-screen chat) cannot be
  // closed, and an inert status region is never read out.
  it.each(['panel', 'dialog', 'overlay', 'status'])('never makes the %s inert', (testId) => {
    render(<Page active />)

    expect(isInert(testId)).toBe(false)
  })

  // Catches a missing cleanup: turning the phone sideways (no longer full
  // screen) would leave the page dead.
  it('releases the page when active turns false', () => {
    const { rerender } = render(<Page active />)

    rerender(<Page active={false} />)

    expect([isInert('nav'), isInert('main')]).toEqual([false, false])
  })

  // Catches the same missing cleanup on close: the chat gone, and the page
  // still unusable.
  it('releases the page when the panel closes', () => {
    const { rerender } = render(<Page active />)

    rerender(<Page active showPanel={false} />)

    expect([isInert('nav'), isInert('main')]).toEqual([false, false])
  })
})
