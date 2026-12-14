/*
  SkillsSection — the short skill list, then two lines of text: other tools
  used, and certifications. All of it comes from data/skills.js.
  Skills with a logo render as 3D orbs (SkillsCanvas, lazy-loaded so three.js
  stays out of the initial bundle); skills without one stay as pills, since a
  technology without its real logo doesn't get an orb. Narrow screens and
  reduced-motion users get pills for everything — WebGL isn't worth the
  battery on a phone.
  The canvas chunk (and its textures) is only requested once the section
  comes within ~600px of the viewport; until then, and while it loads, the
  same pills show. Once loaded it stays mounted — the canvas pauses its own
  rendering when off-screen. If the chunk fails to load, the pills stay.
  No props.
*/
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { stack, alsoUsed, certifications } from '../data/skills.js'
import ErrorBoundary from './ErrorBoundary.jsx'
import './Skills.css'

const SkillsCanvas = lazy(() => import('./canvas/SkillsCanvas.jsx'))

const withLogos = stack.filter((s) => s.texture)
const withoutLogos = stack.filter((s) => !s.texture)

/* True while the media query matches; updates if the window changes. */
function useMediaQuery(query) {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    const list = window.matchMedia(query)
    const update = () => setMatches(list.matches)

    update()
    list.addEventListener('change', update)
    return () => list.removeEventListener('change', update)
  }, [query])

  return matches
}

/* Latches true the first time `ref` comes within 600px of the viewport.
   Only watches while `enabled`. Without IntersectionObserver it is true
   straight away. */
function useNearViewport(ref, enabled) {
  const [near, setNear] = useState(false)

  useEffect(() => {
    if (!enabled || near) return
    if (typeof window.IntersectionObserver !== 'function') {
      setNear(true)
      return
    }
    const observer = new window.IntersectionObserver(
      (entries) => {
        // The first report after observe() is often "not intersecting".
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin: '600px 0px' }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref, enabled, near])

  return near
}

function SkillPills({ items }) {
  return (
    <div className="skills-grid">
      {items.map((skill) => (
        <div className="skill-pill" key={skill.label}>
          <i className={skill.icon} aria-hidden="true"></i> {skill.label}
        </div>
      ))}
    </div>
  )
}

/* A small heading with its items run together as one line of text. */
function SkillsLine({ title, items }) {
  return (
    <div className="skills-line">
      <h3 className="skills-line-label">{title}</h3>
      <ul className="skills-line-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

function SkillsSection() {
  const sectionRef = useRef(null)
  // The 3D version only where it is a good idea: enough width, and the
  // visitor has not asked for reduced motion.
  const wide = useMediaQuery('(min-width: 700px)')
  const calm = useMediaQuery('(prefers-reduced-motion: no-preference)')
  const canvasAllowed = wide && calm
  // Two even rows need more width than four across; below 900px keep four.
  const roomy = useMediaQuery('(min-width: 900px)')
  const columns = roomy ? Math.ceil(withLogos.length / 2) : 4
  const near = useNearViewport(sectionRef, canvasAllowed)

  return (
    <section id="skills" ref={sectionRef}>
      <div className="section-inner">
        <header className="skills-head">
          <span className="eyebrow">INVENTORY</span>
          <h2 className="section-title">SKILLS</h2>
          {canvasAllowed && <p className="skills-hint">Drag an orb to spin it.</p>}
        </header>

        <div className="skills-orbs">
          {canvasAllowed ? (
            <>
              {near ? (
                // If the chunk never arrives (a dropped connection, or a deploy
                // that replaced the file since this page was opened), keep the
                // pills rather than letting the failure blank the whole page.
                <ErrorBoundary fallback={<SkillPills items={withLogos} />}>
                  <Suspense fallback={<SkillPills items={withLogos} />}>
                    <SkillsCanvas items={withLogos} columns={columns} />
                  </Suspense>
                </ErrorBoundary>
              ) : (
                <SkillPills items={withLogos} />
              )}
              {withoutLogos.length > 0 && <SkillPills items={withoutLogos} />}
            </>
          ) : (
            <SkillPills items={stack} />
          )}
        </div>

        <SkillsLine title="Also used" items={alsoUsed} />
        <SkillsLine title="Certifications" items={certifications.map((cert) => cert.label)} />
      </div>
    </section>
  )
}

export default SkillsSection
