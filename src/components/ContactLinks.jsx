/*
  ContactLinks — the direct ways to reach Mina, shown beside the message
  form: email, LinkedIn, GitHub and the resume. Every address comes from
  data/bio.js. No props. Styled in ContactForm.css (.contact-links), with
  the rest of the Contact section.
*/
import ExternalLink from './ExternalLink.jsx'
import { bio } from '../data/bio.js'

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
          <ExternalLink href={bio.linkedin}>LinkedIn profile</ExternalLink>
        </dd>
      </div>
      <div className="contact-link-row">
        <dt>GITHUB</dt>
        <dd>
          <ExternalLink href={bio.github}>GitHub profile</ExternalLink>
        </dd>
      </div>
      <div className="contact-link-row">
        <dt>RESUME</dt>
        <dd>
          <ExternalLink href={bio.resume}>Resume (PDF)</ExternalLink>
        </dd>
      </div>
    </dl>
  )
}

export default ContactLinks
