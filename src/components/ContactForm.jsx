/*
  ContactForm — "Get In Touch" section.
  Starts as a centered intro (eyebrow + heading + "Contact Me" button).
  Clicking the button reveals the contact content inline: message form
  (left) + email/phone/socials/resume (right). The form sends through
  sendContactMessage (src/lib/contact.js), which reports real success only.
  No props. Owns the reveal toggle, the sending/disabled state, the status
  live region and the hidden "Website" honeypot that silently drops bots.
*/
import { useEffect, useRef, useState } from 'react'
import { bio } from '../data/bio.js'
import { sendContactMessage } from '../lib/contact.js'
import './ContactForm.css'

const SUCCESS_MS = 6000

function ContactForm() {
  const [revealed, setRevealed] = useState(false)
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)
  const clearTimer = useRef(null)

  useEffect(() => () => clearTimeout(clearTimer.current), [])

  const succeed = (form) => {
    setStatus('Message sent successfully ✅')
    form.reset()
    clearTimer.current = setTimeout(() => setStatus(''), SUCCESS_MS)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (sending) return
    const form = e.target
    clearTimeout(clearTimer.current)

    // Honeypot: only bots fill the hidden Website field. Send nothing, but
    // answer exactly like a real success so they get no signal.
    if (form.elements.Website.value) return succeed(form)

    const formData = new FormData(form)
    formData.delete('Website')
    setStatus('Sending... ⏳')
    setSending(true)

    sendContactMessage(formData)
      .then(() => succeed(form))
      .catch((error) => {
        console.error('Contact form error:', error.message)
        setStatus('Something went wrong — please email me directly.')
      })
      .finally(() => setSending(false))
  }

  return (
    <section id="contact">
      <div className="section-inner contact-inner">
        {/* Centered intro */}
        <div className="contact-intro">
          <span className="eyebrow">What's Next?</span>
          <h2 className="section-title">Get In Touch</h2>
          <button
            className="btn btn-primary contact-reveal-btn"
            onClick={() => setRevealed((v) => !v)}
            aria-expanded={revealed}
            aria-controls="contact-panel"
          >
            {revealed ? (
              <><i className="fa-solid fa-chevron-up" aria-hidden="true"></i> Collapse</>
            ) : (
              <><i className="fa-solid fa-envelope" aria-hidden="true"></i> Contact Me</>
            )}
          </button>
        </div>

        {/* Revealed content */}
        {revealed && (
          <div className="contact-reveal" id="contact-panel">
            {/* Left: details + socials + resume */}
            <div className="contact-left">
              <div className="contact-details">
                <p>
                  <i className="fa-solid fa-paper-plane" aria-hidden="true"></i>
                  <a href={`mailto:${bio.email}`}>{bio.email}</a>
                </p>
                <p>
                  <i className="fa-solid fa-square-phone" aria-hidden="true"></i>
                  {/* US number: tel: gets +1 and the ten digits; the text keeps the dashes. */}
                  <a href={`tel:+1${bio.phone.replace(/\D/g, '')}`}>{bio.phone}</a>
                </p>
              </div>

              <div className="social-icons contact-socials">
                <a
                  href={bio.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                >
                  <i className="fa-brands fa-linkedin" aria-hidden="true"></i>
                </a>
                <a
                  href={bio.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                >
                  <i className="fa-brands fa-github" aria-hidden="true"></i>
                </a>
              </div>

              <a href={bio.resume} download className="btn btn-outline contact-resume">
                <i className="fa-solid fa-file-arrow-down" aria-hidden="true"></i> Download Resume
              </a>
            </div>

            {/* Right: message form */}
            <div className="contact-right">
              <form className="contact-form" name="submit-to-google-sheet" onSubmit={handleSubmit}>
                <div className="contact-field">
                  <label className="contact-label" htmlFor="contact-name">Name</label>
                  <input id="contact-name" type="text" name="Name" placeholder="Your Name"
                    autoComplete="name" maxLength={100} required />
                </div>
                <div className="contact-field">
                  <label className="contact-label" htmlFor="contact-email">Email</label>
                  <input id="contact-email" type="email" name="Email" placeholder="Your Email"
                    autoComplete="email" maxLength={254} required />
                </div>
                <div className="contact-field">
                  <label className="contact-label" htmlFor="contact-message">Message</label>
                  <textarea id="contact-message" name="Message" rows="6" placeholder="Your Message"
                    maxLength={5000} required></textarea>
                </div>
                {/* Honeypot: off-screen, out of the tab order and the a11y tree.
                    The data-* attributes ask password managers (1Password,
                    LastPass, Dashlane) not to fill it: a real visitor whose
                    manager filled this field would have their message dropped. */}
                <div className="contact-trap" aria-hidden="true">
                  <input
                    type="text"
                    name="Website"
                    tabIndex={-1}
                    autoComplete="off"
                    data-1p-ignore
                    data-lpignore="true"
                    data-form-type="other"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={sending}>
                  Send Message ✉️
                </button>
              </form>
              <span className="contact-status" role="status">{status}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default ContactForm
