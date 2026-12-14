/*
  useMediaQuery — true while a CSS media query matches, and re-renders the
  caller when that changes (the window is resized, the phone is turned, an
  OS setting is switched with the page open).

  useMediaQuery(query): `query` is the text of a media query, for example
  '(min-width: 700px)'. Returns a boolean.

  Where window.matchMedia does not exist (old browsers, jsdom) it reports
  false and never throws.
*/
import { useEffect, useState } from 'react'

function getQueryList(query) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(query)
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => Boolean(getQueryList(query)?.matches))

  useEffect(() => {
    const list = getQueryList(query)
    if (!list) return undefined

    const update = () => setMatches(list.matches)
    update() // in case it changed between the first render and this effect

    // Safari before 14 only has the older addListener API.
    if (list.addEventListener) {
      list.addEventListener('change', update)
      return () => list.removeEventListener('change', update)
    }
    list.addListener(update)
    return () => list.removeListener(update)
  }, [query])

  return matches
}
