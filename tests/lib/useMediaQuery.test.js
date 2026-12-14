/* useMediaQuery(query): true while a CSS media query matches, live.

   usePrefersReducedMotion.test.js already covers, through the one-line
   wrapper, the update on change, the listener removed on unmount and the
   missing-matchMedia case. This file covers what that wrapper cannot reach:
   the answer on the very first render, a change that lands before the
   effect runs, browsers with only one of the two listener APIs, and a caller
   that switches to a different query.

   fakeMatchMedia() below answers each query from a table the test sets, and
   offers only the listener API it is asked for, so a hook that calls the
   other one throws instead of quietly passing. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useMediaQuery } from '../../src/lib/useMediaQuery.js'

const WIDE = '(min-width: 700px)'
const ROOMY = '(min-width: 900px)'

afterEach(() => vi.unstubAllGlobals())

/* api 'modern': addEventListener only. api 'legacy': addListener only
   (Safari before 14). set(query, value) changes the answer and tells that
   query's listeners, the way a resize would. */
function fakeMatchMedia({ api = 'modern', answers = {} } = {}) {
  const state = { ...answers }
  const lists = []
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => {
      const listeners = new Set()
      const list = {
        media: query,
        get matches() {
          return Boolean(state[query])
        },
      }
      if (api === 'modern') {
        list.addEventListener = (type, fn) => type === 'change' && listeners.add(fn)
        list.removeEventListener = (type, fn) => type === 'change' && listeners.delete(fn)
      } else {
        list.addListener = (fn) => listeners.add(fn)
        list.removeListener = (fn) => listeners.delete(fn)
      }
      lists.push({ list, listeners })
      return list
    })
  )
  return {
    set(query, value) {
      state[query] = value
      lists
        .filter(({ list }) => list.media === query)
        .forEach(({ listeners }) => listeners.forEach((fn) => fn({ matches: value, media: query })))
    },
    listenerCount: () => lists.reduce((n, { listeners }) => n + listeners.size, 0),
  }
}

describe('useMediaQuery', () => {
  // Catches a hook that starts at false and corrects itself in an effect:
  // every desktop visitor would get a frame of the phone layout first.
  it('has the right answer on the very first render', () => {
    fakeMatchMedia({ answers: { [WIDE]: true } })
    const seen = []

    renderHook(() => {
      const matches = useMediaQuery(WIDE)
      seen.push(matches)
      return matches
    })

    expect(seen[0]).toBe(true)
  })

  // Catches the effect relying on the 'change' event alone: a window resized
  // between the first render and the effect fires no event the hook can hear.
  it('picks up a change made between the first render and its effect', () => {
    const media = fakeMatchMedia({ answers: { [WIDE]: false } })
    let changed = false

    const { result } = renderHook(() => {
      const matches = useMediaQuery(WIDE)
      if (!changed) {
        changed = true
        media.set(WIDE, true) // no listener is attached yet
      }
      return matches
    })

    expect(result.current).toBe(true)
  })

  // Catches the hook reaching for addListener first: browsers that have
  // dropped the deprecated API would throw.
  it('updates through addEventListener where that is all the browser has', () => {
    const media = fakeMatchMedia({ api: 'modern', answers: { [WIDE]: false } })
    const { result } = renderHook(() => useMediaQuery(WIDE))

    act(() => media.set(WIDE, true))

    expect(result.current).toBe(true)
  })

  // Catches the legacy branch deleted: Safari 13 would throw on
  // addEventListener, or never hear the change.
  it('updates through addListener on browsers without addEventListener', () => {
    const media = fakeMatchMedia({ api: 'legacy', answers: { [WIDE]: false } })
    const { result } = renderHook(() => useMediaQuery(WIDE))

    act(() => media.set(WIDE, true))

    expect(result.current).toBe(true)
  })

  // Catches a legacy listener left behind on unmount.
  it('removes its addListener listener on unmount', () => {
    const media = fakeMatchMedia({ api: 'legacy' })
    const { unmount } = renderHook(() => useMediaQuery(WIDE))
    expect(media.listenerCount()).toBe(1)

    unmount()

    expect(media.listenerCount()).toBe(0)
  })

  // Catches an effect that runs once ([] deps): a caller that changes its
  // query would keep the old query's answer.
  it('answers the new query when the caller passes a different one', () => {
    fakeMatchMedia({ answers: { [WIDE]: true, [ROOMY]: false } })
    const { result, rerender } = renderHook(({ query }) => useMediaQuery(query), {
      initialProps: { query: WIDE },
    })
    expect(result.current).toBe(true)

    rerender({ query: ROOMY })

    expect(result.current).toBe(false)
  })
})
