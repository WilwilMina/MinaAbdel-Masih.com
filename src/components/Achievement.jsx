/*
  Achievement — the banner shown once every project has been opened: a
  congratulation, a resume button, Reset (start the scoreboard over) and
  Close. It waits for the project window (and the secret terminal, which
  covers the whole screen) to close before appearing, and can be reopened
  from the scoreboard's bonus button. A visitor who has found an easter egg
  (lib/secrets.js) gets one more line saying so.
  Keyboard: the banner takes focus when it appears, Escape closes it (unless
  the key was pressed inside something else, such as the chat, which has its
  own use for Escape), and focus goes back to wherever it was before.
  A burst of pixel confetti plays when it appears, except under reduced
  motion, where no confetti is rendered at all.
  Mounted once in App.jsx. Reads the progress and secrets stores and
  data/bio.js; no props.
*/
import { useEffect, useRef } from 'react'
import { bio } from '../data/bio.js'
import { dismissBonus, resetProgress, useProgress } from '../lib/progress.js'
import { useSecrets } from '../lib/secrets.js'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion.js'
import ExternalLink from './ExternalLink.jsx'
import './Achievement.css'

const COLORS = ['var(--amber)', 'var(--green)', 'var(--text)']

// 24 pieces thrown outward in a ring, at three distances. Fixed rather than
// random so the burst looks the same every time and needs no state.
const PIECES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2
  const distance = 110 + (i % 3) * 55
  return {
    '--dx': `${Math.round(Math.cos(angle) * distance)}px`,
    '--dy': `${Math.round(Math.sin(angle) * distance * 0.7)}px`,
    '--c': COLORS[i % COLORS.length],
  }
})

function Achievement() {
  const { bonusOpen, openId, total } = useProgress()
  const { found, terminalOpen } = useSecrets()
  const reducedMotion = usePrefersReducedMotion()
  const shown = bonusOpen && openId === null && !terminalOpen
  const bannerRef = useRef(null)
  const returnFocusRef = useRef(null)

  // Runs an action that hides the banner, then puts focus back where it was
  // (the card or scoreboard button the visitor came from), so it is not lost.
  // The check waits one tick: Reset removes the scoreboard's bonus button, and
  // if focus came from there it goes to the first project instead.
  const leave = (action) => {
    const target = returnFocusRef.current
    action()
    setTimeout(() => {
      const usable = target && target !== document.body && target.isConnected
      const next = usable ? target : document.querySelector('#projects button')
      // preventScroll: handing focus back must not jump the page.
      next?.focus({ preventScroll: true })
    }, 0)
  }

  useEffect(() => {
    if (!shown) return

    returnFocusRef.current = document.activeElement
    bannerRef.current?.focus()

    // The Escape press that closed the project window is still travelling
    // up the page when the banner appears; only a later press may close it.
    const shownAt = performance.now()
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || event.timeStamp <= shownAt) return
      // An Escape pressed inside the chat or a form belongs to that, not to
      // the banner. Only a press in the banner, or with nothing focused, counts.
      const here = bannerRef.current?.contains(event.target) || event.target === document.body
      if (here) leave(dismissBonus)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [shown])

  return (
    <>
      {/* Always in the page, so screen readers announce the banner when it
          appears. Empty the rest of the time. */}
      <div role="status" className="visually-hidden">
        {shown ? `Achievement unlocked: all ${total} projects explored.${found ? ' And you found a secret.' : ''}` : ''}
      </div>

      {shown && (
        // data-overlay: the banner is drawn above the full-screen chat, so
        // the chat must not switch it off (see lib/usePageInert.js).
        <section
          className="achievement"
          aria-labelledby="achievement-title"
          ref={bannerRef}
          tabIndex={-1}
          data-overlay
        >
          <div className="achievement-box">
            {!reducedMotion && (
              <div className="achievement-confetti" aria-hidden="true">
                {PIECES.map((style, i) => (
                  <span key={i} style={style}></span>
                ))}
              </div>
            )}

            <h2 id="achievement-title" className="achievement-title">ACHIEVEMENT UNLOCKED</h2>
            <p className="achievement-text">
              You've seen everything. You now know more than my recruiter does.
            </p>
            {found && <p className="achievement-secret">…and you found a secret.</p>}

            <div className="achievement-actions">
              <ExternalLink href={bio.resume} className="btn btn-primary">
                Grab my resume
              </ExternalLink>
              <button type="button" className="btn btn-outline" onClick={() => leave(resetProgress)}>
                Reset
              </button>
            </div>

            <button type="button" className="achievement-close" onClick={() => leave(dismissBonus)}>
              Close
            </button>
          </div>
        </section>
      )}
    </>
  )
}

export default Achievement
