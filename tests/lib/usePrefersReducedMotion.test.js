/* R1 — usePrefersReducedMotion(): true while the visitor asks for reduced
   motion, live-updating, and safe where matchMedia does not exist. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import usePrefersReducedMotion from '../../src/lib/usePrefersReducedMotion.js'
import { stubMatchMedia } from '../helpers/matchMedia.js'

afterEach(() => vi.unstubAllGlobals())

describe('usePrefersReducedMotion', () => {
  it('R1: returns true when the visitor prefers reduced motion', () => {
    stubMatchMedia({ reducedMotion: true })

    const { result } = renderHook(() => usePrefersReducedMotion())

    expect(result.current).toBe(true)
  })

  it('R1: updates when the setting changes while the page is open', () => {
    const media = stubMatchMedia({ reducedMotion: false })
    const { result } = renderHook(() => usePrefersReducedMotion())
    expect(result.current).toBe(false)

    act(() => media.setReducedMotion(true))

    expect(result.current).toBe(true)
  })

  // Catches a dropped effect cleanup: every consumer (starfield, typing text,
  // footer) would leak a listener per mount.
  it('R1: removes its change listener on unmount', () => {
    const media = stubMatchMedia({ reducedMotion: false })
    const { unmount } = renderHook(() => usePrefersReducedMotion())
    expect(media.listenerCount()).toBeGreaterThan(0)

    unmount()

    expect(media.listenerCount()).toBe(0)
  })

  it('R1: returns false, without throwing, where window.matchMedia is missing', () => {
    expect(window.matchMedia).toBeUndefined() // jsdom has none

    const { result } = renderHook(() => usePrefersReducedMotion())

    expect(result.current).toBe(false)
  })
})
