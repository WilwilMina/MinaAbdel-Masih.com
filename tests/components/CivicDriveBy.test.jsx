/* CivicDriveBy: the little pixel-art Civic that drives across the bottom of
   the screen once per driveBy() (the chat's "1342" / "vroom" easter egg).
   Decoration only: hidden from screen readers, and never drawn under
   reduced motion.

   The drive-by count lives in lib/secrets.js at module level with no reset,
   so every test imports the store and the component afresh
   (vi.resetModules). matchMedia is the shared stub. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import { stubMatchMedia } from '../helpers/matchMedia.js'

let CivicDriveBy
let secrets

beforeEach(async () => {
  localStorage.clear()
  vi.resetModules()
  ;[{ default: CivicDriveBy }, secrets] = await Promise.all([
    import('../../src/components/CivicDriveBy.jsx'),
    import('../../src/lib/secrets.js'),
  ])
})
afterEach(() => vi.unstubAllGlobals())

const cars = (container) => container.querySelectorAll('svg.civic-drive')

describe('CivicDriveBy', () => {
  it('draws nothing before the first drive-by', () => {
    stubMatchMedia({ reducedMotion: false })

    const { container } = render(<CivicDriveBy />)

    expect(container.innerHTML).toBe('')
  })

  // Catches the car being announced to screen readers, drawn twice, or
  // drawn as something other than inline SVG rects (an image request).
  it('after driveBy, draws one aria-hidden svg.civic-drive made of rects', () => {
    stubMatchMedia({ reducedMotion: false })
    const { container } = render(<CivicDriveBy />)

    act(() => secrets.driveBy())

    expect(cars(container)).toHaveLength(1)
    expect(cars(container)[0].getAttribute('aria-hidden')).toBe('true')
    expect(cars(container)[0].querySelectorAll('rect').length).toBeGreaterThan(0)
  })

  // Catches the car staying parked on screen after its drive.
  it('removes the car when its animation ends', () => {
    stubMatchMedia({ reducedMotion: false })
    const { container } = render(<CivicDriveBy />)
    act(() => secrets.driveBy())

    fireEvent.animationEnd(cars(container)[0])

    expect(cars(container)).toHaveLength(0)
  })

  // Catches a one-shot flag: a second "vroom" would do nothing.
  it('drives by again on a second driveBy after the first has finished', () => {
    stubMatchMedia({ reducedMotion: false })
    const { container } = render(<CivicDriveBy />)
    act(() => secrets.driveBy())
    fireEvent.animationEnd(cars(container)[0])

    act(() => secrets.driveBy())

    expect(cars(container)).toHaveLength(1)
  })

  // A CSS animation only restarts on a new element. Catches a "vroom" typed
  // while the car is still crossing being ignored (the same element kept,
  // so the car carries on from where it was).
  it('a second driveBy while the car is still crossing replaces it with a new car', () => {
    stubMatchMedia({ reducedMotion: false })
    const { container } = render(<CivicDriveBy />)
    act(() => secrets.driveBy())
    const first = cars(container)[0]

    act(() => secrets.driveBy())

    expect(cars(container)).toHaveLength(1)
    expect(cars(container)[0]).not.toBe(first)
  })

  it('never draws the car when the visitor prefers reduced motion', () => {
    stubMatchMedia({ reducedMotion: true })
    const { container } = render(<CivicDriveBy />)

    act(() => secrets.driveBy())

    expect(cars(container)).toHaveLength(0)
    expect(container.querySelector('svg')).toBeNull()
  })

  // A skipped drive must be dropped, not queued. Catches a car setting off
  // by itself, long after the "vroom", when the visitor switches reduced
  // motion off; and the next real drive-by then not showing.
  it('a drive skipped under reduced motion does not appear when reduced motion turns off; the next driveBy does', () => {
    const media = stubMatchMedia({ reducedMotion: true })
    const { container } = render(<CivicDriveBy />)
    act(() => secrets.driveBy())

    act(() => media.setReducedMotion(false))
    expect(cars(container)).toHaveLength(0)

    act(() => secrets.driveBy())
    expect(cars(container)).toHaveLength(1)
  })
})
