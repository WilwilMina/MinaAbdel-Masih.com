/* R5 — the starfield follows the reduced-motion setting live.

   "Animating" is observed through requestAnimationFrame: the stub records each
   request and hands back an increasing id, but never runs the callback, so the
   count is exactly the frames the component asked for by itself. Stopping is
   observed as cancelAnimationFrame(<the latest id>) with no new request after.
   jsdom has no 2D context, so getContext returns a do-nothing stand-in. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import ParticleCanvas from '../../src/components/ParticleCanvas.jsx'
import { stubMatchMedia } from '../helpers/matchMedia.js'

let raf
let caf
let nextId

beforeEach(() => {
  nextId = 0
  raf = vi.fn(() => ++nextId)
  caf = vi.fn()
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', caf)

  const noop = () => {}
  const ctx = { clearRect: noop, beginPath: noop, arc: noop, fill: noop }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ParticleCanvas', () => {
  it('R5: stops animating when reduced motion turns on', () => {
    const media = stubMatchMedia({ reducedMotion: false })
    render(<ParticleCanvas />)
    expect(raf).toHaveBeenCalled()
    const framesBefore = raf.mock.calls.length

    act(() => media.setReducedMotion(true))

    expect(caf).toHaveBeenCalledWith(nextId)
    expect(raf).toHaveBeenCalledTimes(framesBefore)
  })

  it('R5: starts animating again when reduced motion turns off', () => {
    const media = stubMatchMedia({ reducedMotion: true })
    render(<ParticleCanvas />)
    expect(raf).not.toHaveBeenCalled()

    act(() => media.setReducedMotion(false))

    expect(raf).toHaveBeenCalled()
  })

  // Passes today (there is no setting listener yet); guards that the new one is removed.
  it('R5: on unmount cancels its frame and no longer reacts to the setting', () => {
    const media = stubMatchMedia({ reducedMotion: false })
    const { unmount } = render(<ParticleCanvas />)
    const lastFrame = nextId
    const framesBefore = raf.mock.calls.length

    unmount()
    act(() => {
      media.setReducedMotion(true)
      media.setReducedMotion(false)
    })

    expect(caf).toHaveBeenCalledWith(lastFrame)
    expect(raf).toHaveBeenCalledTimes(framesBefore)
  })
})
