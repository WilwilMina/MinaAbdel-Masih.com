/* A stand-in for window.matchMedia, which jsdom lacks.

   stubMatchMedia({ reducedMotion }) installs it with vi.stubGlobal and returns
   a controller. Undo it with vi.unstubAllGlobals() in afterEach.

   The reduced-motion queries answer: "(prefers-reduced-motion: reduce)"
   matches when reducedMotion is true, "(prefers-reduced-motion: no-preference)"
   when it is false. Whitespace inside the query is ignored.

   Width queries answer only when a viewport width is given:
   stubMatchMedia({ width: 800 }) makes "(min-width: 700px)" match and
   "(min-width: 900px)" not; "(max-width: Npx)" matches when width <= N.
   Without `width`, every other query (min-width included) reports false and
   never changes.

   setReducedMotion(next) flips the setting the way a visitor would in their OS:
   every live MediaQueryList's `matches` updates, and each one whose answer
   changed fires its 'change' listeners (addEventListener) and legacy listeners
   (addListener) with { matches, media }. It calls the listeners synchronously,
   so wrap it in act() when React state depends on it. */
import { vi } from 'vitest'

const normalise = (query) => String(query).replace(/\s+/g, '').toLowerCase()
const REDUCE = '(prefers-reduced-motion:reduce)'
const NO_PREFERENCE = '(prefers-reduced-motion:no-preference)'

export function stubMatchMedia({ reducedMotion = false, width } = {}) {
  let reduced = reducedMotion
  const lists = []

  const evaluate = (query) => {
    const q = normalise(query)
    if (q === REDUCE) return reduced
    if (q === NO_PREFERENCE) return !reduced
    const size = typeof width === 'number' && q.match(/^\((min|max)-width:(\d+)px\)$/)
    if (size) return size[1] === 'min' ? width >= Number(size[2]) : width <= Number(size[2])
    return false
  }

  const matchMedia = vi.fn((query) => {
    const listeners = new Set()
    const mql = {
      media: query,
      get matches() {
        return evaluate(query)
      },
      onchange: null,
      addEventListener: (type, fn) => {
        if (type === 'change') listeners.add(fn)
      },
      removeEventListener: (type, fn) => {
        if (type === 'change') listeners.delete(fn)
      },
      addListener: (fn) => listeners.add(fn),
      removeListener: (fn) => listeners.delete(fn),
      dispatchEvent: () => true,
      _listeners: listeners,
    }
    lists.push(mql)
    return mql
  })

  vi.stubGlobal('matchMedia', matchMedia)

  return {
    matchMedia,
    setReducedMotion(next) {
      if (next === reduced) return
      const before = lists.map((mql) => mql.matches)
      reduced = next
      lists.forEach((mql, i) => {
        if (mql.matches === before[i]) return
        const event = { matches: mql.matches, media: mql.media }
        mql._listeners.forEach((fn) => fn(event))
        if (typeof mql.onchange === 'function') mql.onchange(event)
      })
    },
    /* Change listeners still attached across every list — 0 after a clean unmount. */
    listenerCount: () => lists.reduce((n, mql) => n + mql._listeners.size, 0),
  }
}
