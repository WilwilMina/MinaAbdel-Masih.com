/*
  Footer — a "CONTINUE?" sign-off: the section links again (the same list the
  nav uses, data/nav.js), a back-to-top button, one line about how the site
  was built, and the copyright with the current year and the name from
  data/bio.js.
  The back-to-top button smooth-scrolls to the top of the page, or jumps
  straight there when the visitor prefers reduced motion, and moves keyboard
  focus to the logo link in the nav.
  No props.
*/
import PixelIcon from './PixelIcon.jsx'
import { bio } from '../data/bio.js'
import { sections } from '../data/nav.js'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion.js'
import './Footer.css'

function Footer() {
  const year = new Date().getFullYear()
  const reducedMotion = usePrefersReducedMotion()

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
    // Keyboard focus goes up with the page (to the logo link), so the next
    // Tab starts from the top instead of from the footer. preventScroll
    // leaves the scrolling to the line above.
    document.querySelector('.nav-logo-link')?.focus({ preventScroll: true })
  }

  return (
    <footer id="footer">
      <div className="footer-inner">
        <div className="footer-top">
          <p className="footer-continue">CONTINUE?</p>

          <nav aria-label="Footer">
            <ul className="footer-links">
              {sections.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <button type="button" className="back-to-top" onClick={scrollToTop} aria-label="Back to top">
            <PixelIcon name="up" />
          </button>
        </div>

        <div className="footer-bottom">
          <span>This site: React + Vite, hand-tuned</span>
          <span>&copy; {year} {bio.name}</span>
        </div>
      </div>
    </footer>
  )
}

export default Footer
