/*
  Nav — the bar fixed to the top of the page.
  - Left: the CRT logo and the MINA.EXE wordmark, linking back to the top.
    Five quick clicks on it open the secret terminal (lib/secrets.js).
  - Right: WORK, SKILLS, ABOUT, CONTACT, in the same order as the page
    (the list lives in data/nav.js; the footer shows it too).
  - Below 720px the links move into a menu (#nav-menu) opened by the
    hamburger button, which names it through aria-controls. Escape closes
    it and returns focus to the button.
  - Under the links sits the scoreboard row (<ScoreHud />).
  - Scroll-spy marks the in-view section's links with aria-current="location".
    While the hero or the quote box is in view no link is marked.
  No props. Menu and scroll-spy state are kept here with hooks.
*/
import { useEffect, useRef, useState } from 'react'
import Logo from './Logo.jsx'
import ScoreHud from './ScoreHud.jsx'
import { sections as LINKS } from '../data/nav.js'
import { logoClicked } from '../lib/secrets.js'
import './Nav.css'

// Every block the scroll-spy watches. The hero and the quote box have no link
// of their own, but they are watched so the WORK link switches off as soon as
// the visitor scrolls back up past the projects.
const SECTION_IDS = ['hero', 'quote', ...LINKS.map((link) => link.href.slice(1))]

function Nav() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeId, setActiveId] = useState('hero')
  const toggleRef = useRef(null)

  // Scroll-spy. The rootMargin leaves a thin band just above the middle of
  // the viewport; whichever watched section crosses it becomes the active one.
  useEffect(() => {
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean)
    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id)
        })
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    )

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  // Escape closes the open menu. If focus was in the nav it goes back to the
  // button that opened the menu, so a keyboard user is not left on a link
  // that just vanished. Focus anywhere else (a form field further down the
  // page) is left where it is.
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      const inNav = document.getElementById('main-nav')?.contains(document.activeElement)
      setMenuOpen(false)
      if (inNav) toggleRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)
  const clickLogo = (event) => {
    closeMenu()
    // Five quick clicks open the secret terminal. That click must not also
    // follow the link: jumping to #hero would take keyboard focus away from
    // the terminal's typing box.
    if (logoClicked()) event.preventDefault()
  }
  const isActive = (link) => activeId === link.href.slice(1)

  // The same links are rendered twice: inline for wide screens, and inside
  // the menu for narrow ones. CSS shows one copy at a time.
  const renderLinks = (onClick) =>
    LINKS.map((link) => (
      <li key={link.href}>
        <a
          href={link.href}
          className={isActive(link) ? 'active' : ''}
          aria-current={isActive(link) ? 'location' : undefined}
          onClick={onClick}
        >
          {link.label}
        </a>
      </li>
    ))

  return (
    <nav id="main-nav" aria-label="Main">
      <div className="nav-inner">
        <a href="#hero" className="nav-logo-link" onClick={clickLogo}>
          <Logo />
          <span className="nav-wordmark">MINA.EXE</span>
          <span className="visually-hidden">, back to top</span>
        </a>

        <ul className="nav-links">{renderLinks()}</ul>

        <button
          ref={toggleRef}
          type="button"
          className={`nav-toggle ${menuOpen ? 'open' : ''}`}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          aria-controls="nav-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      <ScoreHud />

      <div id="nav-menu" className={`nav-menu ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
        <ul>{renderLinks(closeMenu)}</ul>
      </div>
    </nav>
  )
}

export default Nav
