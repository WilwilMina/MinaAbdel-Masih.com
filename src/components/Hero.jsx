/*
  Hero — the first screen: a "player card" for Mina.
  Renders the label, the name, the intro, a row of stats, three buttons
  (resume, GitHub, LinkedIn) and the "currently" line.
  Copy comes from data/hero.js and data/now.js; links come from data/bio.js.
  Everything is visible as soon as the page loads; nothing fades in.
  No props.
*/
import ExternalLink from './ExternalLink.jsx'
import PixelIcon from './PixelIcon.jsx'
import { bio } from '../data/bio.js'
import { label, intro, stats } from '../data/hero.js'
import { now } from '../data/now.js'
import './Hero.css'

function Hero() {
  return (
    <section id="hero">
      <div className="hero-content">
        <p className="hero-label">{label}</p>

        {/* The span keeps "Abdel-Masih" on one line; the name may only wrap
            at the space. */}
        <h1 className="hero-name">
          Mina <span className="hero-name-keep">Abdel-Masih</span>
        </h1>

        <p className="hero-intro">{intro}</p>

        <dl className="hero-stats">
          {stats.map((stat) => (
            <div className="hero-stat" key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>

        <div className="hero-actions">
          <ExternalLink href={bio.resume} className="btn btn-primary">
            <PixelIcon name="play" /> PRESS START: RESUME
          </ExternalLink>
          <ExternalLink href={bio.github} className="btn btn-outline">
            GITHUB
          </ExternalLink>
          <ExternalLink href={bio.linkedin} className="btn btn-outline">
            LINKEDIN
          </ExternalLink>
        </div>

        <p className="hero-now">
          <span className="hero-now-item">
            <span className="hero-now-key">Building:</span> {now.building}
          </span>
          <span className="hero-now-item">
            <span className="hero-now-key">Learning:</span> {now.learning}
          </span>
          <span className="hero-now-item">
            <span className="hero-now-key">Last updated:</span> {now.updated}
          </span>
        </p>
      </div>
    </section>
  )
}

export default Hero
