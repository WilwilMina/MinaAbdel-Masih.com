/*
  usePageInert — while a full-screen panel is open, takes the rest of the
  page out of the tab order and hides it from screen readers, so nobody can
  land on a link they cannot see behind the panel.

  usePageInert(ref, query): `ref` points at the panel; `query` is the media
  query under which the panel covers the whole screen. Everything next to
  the panel in the page is made `inert` while the query matches, and
  released when it stops matching or the panel closes.

  Does nothing where window.matchMedia does not exist (old browsers, jsdom).
*/
import { useEffect } from 'react'

export function usePageInert(ref, query) {
  useEffect(() => {
    const panel = ref.current
    if (!panel?.parentElement || typeof window.matchMedia !== 'function') return undefined

    const media = window.matchMedia(query)
    // Left alone: pop-up dialogs, which open above the panel and must stay
    // usable, and status regions, which are invisible and only exist to be
    // read out (an inert one would stay silent).
    const others = [...panel.parentElement.children].filter(
      (el) => el !== panel && el.tagName !== 'DIALOG' && el.getAttribute('role') !== 'status'
    )
    const apply = () => others.forEach((el) => { el.inert = media.matches })

    apply()
    media.addEventListener('change', apply)
    return () => {
      media.removeEventListener('change', apply)
      others.forEach((el) => { el.inert = false })
    }
  }, [ref, query])
}
