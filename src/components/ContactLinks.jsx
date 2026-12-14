/*
  ContactLinks — the direct ways to reach Mina, shown beside the message
  form: email, LinkedIn, GitHub and the resume. Every address comes from
  data/bio.js. No props.
*/
import { bio } from '../data/bio.js'

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }

// Said by screen readers after a link's text; not shown on screen.
const newTabNote = <span className="visually-hidden"> (opens in a new tab)</span>

function ContactLinks() {
  return (
    <dl className="contact-links">
      <div className="contact-link-row">
        <dt>EMAIL</dt>
        <dd>
          <a href={`mailto:${bio.email}`}>{bio.email}</a>
        </dd>
      </div>
      <div className="contact-link-row">
        <dt>LINKEDIN</dt>
        <dd>
          <a href={bio.linkedin} {...NEW_TAB}>
            LinkedIn profile{newTabNote}
          </a>
        </dd>
      </div>
      <div className="contact-link-row">
        <dt>GITHUB</dt>
        <dd>
          <a href={bio.github} {...NEW_TAB}>
            GitHub profile{newTabNote}
          </a>
        </dd>
      </div>
      <div className="contact-link-row">
        <dt>RESUME</dt>
        <dd>
          <a href={bio.resume} {...NEW_TAB}>
            Resume (PDF){newTabNote}
          </a>
        </dd>
      </div>
    </dl>
  )
}

export default ContactLinks
