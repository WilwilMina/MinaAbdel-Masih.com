/*
  AboutSection — the "player profile": a square photo beside the bio, then
  labelled lines for experience, academics and honors, and the desk setup
  ("Loadout") with its own photo frame.
  All copy lives in data/about.js and data/setup.js; this file is layout only.
  The photo and bio stack into one column on narrow screens (About.css).
  No props.
*/
import { photo, paragraphs, experience, academics, honors } from '../data/about.js'
import { setup } from '../data/setup.js'
import './About.css'

function AboutSection() {
  return (
    <section id="about" className="section-frosted">
      <div className="section-inner">
        <header className="about-head">
          <span className="eyebrow">PLAYER PROFILE</span>
          <h2 className="section-title">ABOUT</h2>
        </header>

        <div className="about-top">
          <div className="about-photo">
            <img src={photo.src} alt={photo.alt} loading="lazy" />
          </div>

          <div className="about-bio">
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </div>

        <div className="info-line">
          <h3 className="info-line-label">Experience</h3>
          <ul className="about-experience">
            {experience.map((job) => (
              <li key={job.org}>
                <span className="about-org">{job.org}</span> {job.detail}
              </li>
            ))}
          </ul>
        </div>

        <div className="info-line">
          <h3 className="info-line-label">Academics</h3>
          <ul className="info-line-list">
            {academics.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="info-line">
          <h3 className="info-line-label">Honors</h3>
          <ul className="info-line-list">
            {honors.map((item) => (
              <li key={item.text}>{item.text}</li>
            ))}
          </ul>
        </div>

        <div className="info-line">
          <h3 className="info-line-label">Loadout</h3>
          <div className="loadout">
            {setup.photo ? (
              <div className="loadout-photo loadout-photo--filled">
                <img src={setup.photo} alt="Mina's desk setup" loading="lazy" />
              </div>
            ) : (
              <div className="loadout-photo">
                <span aria-hidden="true">PHOTO COMING SOON</span>
              </div>
            )}

            <dl className="loadout-items">
              {setup.items.map((item) => (
                <div className="loadout-item" key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutSection
