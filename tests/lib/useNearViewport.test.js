/* useNearViewport(ref, enabled, margin): turns true the first time the
   element comes near the screen, and stays true.

   SkillsSection.test.jsx covers it in place: the latch, the observer let go
   once near, the generous default margin, and the no-IntersectionObserver
   fallback. This file covers the two cases that section never shows: the
   hook switched off, and the element leaving the page before it was ever
   near.

   FakeObserver records each observer's targets; report(isIntersecting)
   calls every observer that still has a target. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useNearViewport } from '../../src/lib/useNearViewport.js'

let observers

beforeEach(() => {
  observers = []
  class FakeObserver {
    constructor(callback, options = {}) {
      this.callback = callback
      this.options = options
      this.targets = new Set()
      observers.push(this)
    }
    observe(el) { this.targets.add(el) }
    unobserve(el) { this.targets.delete(el) }
    disconnect() { this.targets.clear() }
    takeRecords() { return [] }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})
afterEach(() => vi.unstubAllGlobals())

const report = (isIntersecting) =>
  observers
    .filter((o) => o.targets.size)
    .forEach((o) => o.callback([...o.targets].map((target) => ({ target, isIntersecting })), o))

const elementRef = () => ({ current: document.createElement('div') })

describe('useNearViewport', () => {
  // Catches `enabled` ignored: under reduced motion the section would latch
  // "near" anyway, and the 3D chunk would load the moment motion is allowed,
  // wherever the visitor is on the page.
  it('stays false and watches nothing while disabled', () => {
    const ref = elementRef()
    const { result } = renderHook(() => useNearViewport(ref, false))

    act(() => report(true))

    expect(result.current).toBe(false)
    expect(observers.filter((o) => o.targets.size)).toEqual([])
  })

  // Catches a missing effect cleanup: an observer left watching a section
  // that is no longer on the page.
  it('stops watching when unmounted before the element was ever near', () => {
    const ref = elementRef()
    const { unmount } = renderHook(() => useNearViewport(ref, true))
    expect(observers.filter((o) => o.targets.size)).toHaveLength(1)

    unmount()

    expect(observers.filter((o) => o.targets.size)).toEqual([])
  })
})
