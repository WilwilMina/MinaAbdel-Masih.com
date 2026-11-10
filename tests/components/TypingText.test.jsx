/* R2 — TypingText holds still under reduced motion and loops otherwise.
   The typing span is aria-hidden, so it is found by its exact text; the
   sr-only copy holds the whole list ("Alpha, Beta") and never matches "Alpha". */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import TypingText from '../../src/components/TypingText.jsx'
import { stubMatchMedia } from '../helpers/matchMedia.js'

const WORDS = ['Alpha', 'Beta']

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('TypingText', () => {
  it('R2: under reduced motion shows the first word, keeps the sr-only list, and leaves no timers running', () => {
    stubMatchMedia({ reducedMotion: true })
    render(<TypingText words={WORDS} />)

    // 5 s: long enough that a running loop would be showing "Beta" by now.
    act(() => vi.advanceTimersByTime(5000))

    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.getByText('Alpha, Beta')).toBeTruthy()
    expect(vi.getTimerCount()).toBe(0)
  })

  // Passes today on purpose: guards the normal path, which must stay exactly as now.
  it('R2: without reduced motion, starts deleting the first word after its 3 s pause', () => {
    stubMatchMedia({ reducedMotion: false })
    render(<TypingText words={WORDS} />)

    act(() => vi.advanceTimersByTime(3000))

    expect(screen.getByText('Alph')).toBeTruthy()
  })
})
