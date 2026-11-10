/*
  SkillsSection — one combined stack ("languages, technologies and tools")
  plus Certifications.
  Skills with a logo render as 3D balls (SkillsCanvas, lazy-loaded so three.js
  stays out of the initial bundle); skills without one stay as pills, since a
  technology without its real logo doesn't get a ball. Narrow screens and
  reduced-motion users get pills for everything — WebGL isn't worth the
  battery on a phone.
  The canvas chunk (and its textures) is only requested once the section
  comes within ~600px of the viewport; until then, and while it loads, the
  same pills show. Once loaded it stays mounted — the canvas pauses its own
  rendering when off-screen. If the chunk fails to load, the pills stay.
*/
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { stack, certifications } from '../data/skills.js'
import ErrorBoundary from './ErrorBoundary.jsx'
import './Skills.css'

const SkillsCanvas = lazy(() => import('./canvas/SkillsCanvas.jsx'))

const withLogos = stack.filter((s) => s.texture)
const withoutLogos = stack.filter((s) => !s.texture)

/* True only where the 3D version is actually a good idea. */
function useCanvasAllowed() {
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 700px)')
    const calm = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const update = () => setAllowed(wide.matches && calm.matches)

    update()
    wide.addEventListener('change', update)
    calm.addEventListener('change', update)
    return () => {
      wide.removeEventListener('change', update)
      calm.removeEventListener('change', update)
    }
  }, [])

  return allowed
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

function SkillsSection() {
  const sectionRef = useRef(null)
  const canvasAllowed = useCanvasAllowed()
  const near = useNearViewport(sectionRef, canvasAllowed)

  return (
    <section id="skills" ref={sectionRef}>
      <div className="section-inner skills-inner">
        <span className="eyebrow">Tech Stack</span>
        <h2 className="section-title">Skills &amp; Tools</h2>
        <p className="skills-subtitle">
          Some of the languages, technologies, and tools I build with.
        </p>

        {canvasAllowed ? (
          <>
            {near ? (
              // If the chunk never arrives (a dropped connection, or a deploy
              // that replaced the file since this page was opened), keep the
              // pills rather than letting the failure blank the whole page.
              <ErrorBoundary fallback={<SkillPills items={withLogos} />}>
                <Suspense fallback={<SkillPills items={withLogos} />}>
                  <SkillsCanvas items={withLogos} columns={4} />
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

        {/* Certifications */}
        <div className="skills-category">
          <h3 className="skills-category-label">Certifications</h3>
          <div className="cert-cards">
            {certifications.map((cert) => (
              <div className="cert-card" key={cert.label}>
                <i className="fa-solid fa-certificate" aria-hidden="true"></i>
                <span>{cert.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default SkillsSection
