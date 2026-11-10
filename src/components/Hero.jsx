/*
  Hero — full-viewport landing section.
  Composes ParticleCanvas (background) + TypingText (animated role) and renders
  the chips, name, sub-intro, CTA buttons, and social links.
  Content fades up on mount via the .hero-content entrance animation in Hero.css.
*/
import TypingText from './TypingText.jsx'
import { bio } from '../data/bio.js'
import './Hero.css'

const CHIPS = [
  { icon: 'fa-solid fa-brain', label: 'AI Focus'   },
  { icon: 'fa-solid fa-robot', label: 'SWE'        },
  { icon: 'fa-solid fa-code',  label: 'Full-Stack' },
]

function Hero() {
  return (
    <section id="hero">
      <div className="hero-content">
        <div className="hero-chips">
          {CHIPS.map((chip) => (
            <span className="chip" key={chip.label}>
              <i className={chip.icon} aria-hidden="true"></i> {chip.label}
            </span>
          ))}
        </div>

        <h1 className="glow-name">Mina Abdel-Masih.</h1>

        <h2 className="hero-role">
          I'm a <TypingText />
        </h2>

        <p className="sub-intro">
          I'm Mina, a CS student at NC State. Most of my projects always start with me wondering, "Is it possible for me to build this?" and spending a whole lot of time trying to figure it out.
        </p>

        <div className="hero-ctas">
          <a href="#projects" className="btn btn-primary">View My Work</a>
          <a href={bio.resume} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
            <i className="fa-solid fa-file-arrow-down" aria-hidden="true"></i> Resume
          </a>
        </div>

        <div className="hero-socials">
          <a
            href={bio.linkedin}
            aria-label="LinkedIn"
            target="_blank"
            rel="noopener noreferrer"
          >
            <i className="fa-brands fa-linkedin" aria-hidden="true"></i>
          </a>
          <a
            href={bio.github}
            aria-label="GitHub"
            target="_blank"
            rel="noopener noreferrer"
          >
            <i className="fa-brands fa-github" aria-hidden="true"></i>
          </a>
        </div>
      </div>
    </section>
  )
}

export default Hero
