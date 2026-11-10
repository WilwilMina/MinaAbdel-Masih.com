/*
  usePrefersReducedMotion — true while the visitor's OS/browser asks for
  reduced motion ("(prefers-reduced-motion: reduce)"), and re-renders the
  caller when they change that setting with the page open.
  No arguments. Returns a boolean.
  Where window.matchMedia does not exist (old browsers, jsdom) it reports
  false and never throws.
*/
import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function getQueryList() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(QUERY)
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => Boolean(getQueryList()?.matches))

  useEffect(() => {
    const mql = getQueryList()
    if (!mql) return

    const onChange = () => setReduced(mql.matches)
    onChange() // sync in case the setting changed between render and effect

    // Safari < 14 only has the legacy addListener API.
    if (mql.addEventListener) {
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    }
    mql.addListener(onChange)
    return () => mql.removeListener(onChange)
  }, [])

  return reduced
}

export default usePrefersReducedMotion
