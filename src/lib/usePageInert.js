/*
  usePageInert — while a panel covers the whole screen, takes the rest of
  the page out of the tab order and hides it from screen readers, so nobody
  can land on a link they cannot see behind the panel.

  usePageInert(ref, active): `ref` points at the panel; `active` is true
  while the panel covers the screen. Everything next to the panel in the
  page is made `inert` while `active`, and released when it turns false or
  the panel closes.

  Three kinds of neighbour are left alone: pop-up dialogs, which open above
  the panel and must stay usable; anything marked `data-overlay`, which is
  drawn above the panel too (the achievement banner); and status regions,
  which are invisible and only exist to be read out (an inert one would stay
  silent).
*/
import { useEffect } from 'react'

export function usePageInert(ref, active) {
  useEffect(() => {
    const panel = ref.current
    if (!active || !panel?.parentElement) return undefined

    // Anything already inert is someone else's to release, so it is skipped.
    const others = [...panel.parentElement.children].filter(
      (el) =>
        el !== panel &&
        !el.inert &&
        el.tagName !== 'DIALOG' &&
        !el.hasAttribute('data-overlay') &&
        el.getAttribute('role') !== 'status'
    )
    others.forEach((el) => { el.inert = true })
    return () => others.forEach((el) => { el.inert = false })
  }, [ref, active])
}
