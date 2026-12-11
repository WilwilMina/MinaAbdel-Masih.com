/* lib/progress.js: the "projects explored" store shared by the scoreboard,
   the cards, the project modal and the achievement banner.

   The store lives at module level, so every test starts from resetProgress()
   and an empty localStorage. State is read the way components read it,
   through useProgress(), which also proves subscribers re-render. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  dismissBonus,
  openProject,
  resetProgress,
  showBonus,
  syncFromStorage,
  useProgress,
} from '../../src/lib/progress.js'

const KEY = 'mina.explored'
const ALL_IDS = [
  'clarity', 'civic', 'pullup', 'apt',
  'rooted', 'stress-test', 'stock-intraday', 'ugrep', 'world-cup', 'access-control',
]

const storedKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
})
afterEach(() => vi.restoreAllMocks())

describe('progress store', () => {
  // Catches double counting a re-opened project and losing the first-open order.
  it('opening records the project as open and explored, once each, in first-open order', () => {
    const { result } = renderHook(() => useProgress())

    act(() => {
      openProject('civic')
      openProject('clarity')
      openProject('civic')
    })

    expect(result.current.openId).toBe('civic')
    expect(result.current.explored).toEqual(['civic', 'clarity'])
    expect(result.current.count).toBe(2)
  })

  // Catches a typo'd id (from a card or the terminal) counting towards the bonus.
  it('ignores an unknown id completely', () => {
    const { result } = renderHook(() => useProgress())
    act(() => openProject('clarity'))

    act(() => openProject('not-a-project'))

    expect(result.current.openId).toBe('clarity')
    expect(result.current.explored).toEqual(['clarity'])
    expect(localStorage.getItem(KEY)).toBe('["clarity"]')
  })

  // Catches the banner re-popping every time a finished visitor opens a card,
  // or being reachable before every project is open. (showBonus once
  // complete is covered through ScoreHud's bonus button.)
  it('unlocks the bonus when the last project is first explored, and only then', () => {
    const { result } = renderHook(() => useProgress())
    act(() => ALL_IDS.slice(0, 9).forEach(openProject))
    act(() => showBonus())
    expect(result.current.bonusOpen).toBe(false)

    act(() => openProject('access-control'))
    expect(result.current).toMatchObject({ bonusOpen: true, count: 10, total: 10, complete: true })

    act(() => {
      dismissBonus()
      openProject('clarity')
    })
    expect(result.current.bonusOpen).toBe(false)
  })

  // Catches the open modal or the banner coming back on reload.
  it('saves only the explored ids, under mina.explored', () => {
    act(() => ALL_IDS.forEach(openProject))

    expect(JSON.parse(localStorage.getItem(KEY))).toEqual(ALL_IDS)
    expect(storedKeys()).toEqual([KEY])
  })

  it('reset empties progress, closes everything and removes the saved key', () => {
    const { result } = renderHook(() => useProgress())
    act(() => ALL_IDS.forEach(openProject))

    act(() => resetProgress())

    expect(result.current).toMatchObject({ explored: [], openId: null, bonusOpen: false, count: 0, complete: false })
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  // Catches a stale id from an older version of the site counting as progress.
  it('syncFromStorage loads saved ids and drops ones that are not projects', () => {
    const { result } = renderHook(() => useProgress())
    localStorage.setItem(KEY, '["civic","retired-project","apt"]')

    act(() => syncFromStorage())

    expect(result.current.explored).toEqual(['civic', 'apt'])
  })

  // Covers both failure branches: JSON that will not parse, and parsed values
  // that are not a list of project ids.
  it('syncFromStorage treats a garbage saved value as no progress, without throwing', () => {
    const { result } = renderHook(() => useProgress())

    for (const value of ['not json', '{"civic":true}', '"civic"', 'null', '[1,null,{}]']) {
      localStorage.setItem(KEY, value)
      act(() => syncFromStorage())
      expect(result.current.explored, value).toEqual([])
    }
  })

  // Catches the other-tab listener being dropped: resetting in one tab would
  // leave this tab's scoreboard showing the old count.
  it('follows a change another tab makes to mina.explored', () => {
    const { result } = renderHook(() => useProgress())
    act(() => openProject('civic'))
    localStorage.setItem(KEY, '["apt","ugrep"]')

    act(() => window.dispatchEvent(new StorageEvent('storage', { key: KEY })))

    expect(result.current.explored).toEqual(['apt', 'ugrep'])
  })

  // Safari private mode and full quotas throw from localStorage.
  it('keeps working in memory when storage throws', () => {
    const boom = () => {
      throw new Error('storage unavailable')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom)
    const { result } = renderHook(() => useProgress())

    act(() => {
      openProject('civic')
      syncFromStorage()
    })
    expect(result.current.explored).toEqual(['civic'])

    act(() => resetProgress())
    expect(result.current.explored).toEqual([])
  })
})
