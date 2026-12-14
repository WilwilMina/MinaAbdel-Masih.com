/*
  useNearViewport — becomes true the first time an element comes close to
  the visible part of the page, and stays true. Used to hold back heavy
  content (the 3D skills) until the visitor is about to reach it.

  useNearViewport(ref, enabled, margin = '600px'):
    ref      a ref to the element to watch
    enabled  only watches while this is true
    margin   how far outside the screen still counts as "near"
  Returns a boolean.

  Without IntersectionObserver (old browsers, jsdom) it is true straight
  away, so the content is never withheld.
*/
import { useEffect, useState } from 'react'

export function useNearViewport(ref, enabled, margin = '600px') {
  const [near, setNear] = useState(false)

  useEffect(() => {
    if (!enabled || near || !ref.current) return undefined
    if (typeof window.IntersectionObserver !== 'function') {
      setNear(true)
      return undefined
    }
    const observer = new window.IntersectionObserver(
      (entries) => {
        // The first report after observe() is often "not intersecting".
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin: `${margin} 0px` }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref, enabled, near, margin])

  return near
}
