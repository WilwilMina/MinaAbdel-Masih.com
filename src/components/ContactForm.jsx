/*
  ContactForm — the Contact section: the direct links (<ContactLinks />) on
  the left and the message form on the right. Everything is visible at once;
  there is nothing to open first.
  The form sends through sendContactMessage (src/lib/contact.js), which
  reports real success only.
  No props. Owns the sending/disabled state, the status live region and the
  hidden "Website" honeypot that silently drops bots. If a send is still
  running after SLOW_MS the status says so, so a slow connection does not
  look like a frozen form; a failure names the email address to use instead.
  The section can take focus (tabIndex -1) so links elsewhere on the page,
  like "Source available on request", can send keyboard users here.
*/
import { useEffect, useRef, useState } from 'react'
import ContactLinks from './ContactLinks.jsx'
import { sendContactMessage } from '../lib/contact.js'
import { bio } from '../data/bio.js'
import './ContactForm.css'

const SUCCESS_MS = 6000
const SLOW_MS = 15000

function ContactForm() {
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)
  const clearTimer = useRef(null)
  const slowTimer = useRef(null)

  useEffect(
    () => () => {
      clearTimeout(clearTimer.current)
      clearTimeout(slowTimer.current)
    },
    []
  )

  const succeed = (form) => {
    setStatus('Message sent.')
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
    setStatus('Sending...')
    setSending(true)
    slowTimer.current = setTimeout(() => setStatus('Still sending, one moment...'), SLOW_MS)

    sendContactMessage(formData)
      .then(() => succeed(form))
      .catch((error) => {
        console.error('Contact form error:', error.message)
        setStatus(`Something went wrong — please email me directly at ${bio.email}.`)
      })
      .finally(() => {
        clearTimeout(slowTimer.current)
        setSending(false)
      })
  }

  return (
    <section id="contact" tabIndex={-1} aria-labelledby="contact-title">
      <div className="section-inner">
        <header className="contact-head">
          <span className="eyebrow">PLAYER 2 · PRESS START</span>
          <h2 className="section-title" id="contact-title">CONTACT</h2>
          <p className="contact-hint">The form lands in my inbox. Email works too.</p>
        </header>

        <div className="contact-grid">
          <ContactLinks />

          <div>
            <form className="contact-form" name="submit-to-google-sheet" onSubmit={handleSubmit}>
              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-name">Name</label>
                <input id="contact-name" type="text" name="Name" placeholder="Your name"
                  autoComplete="name" maxLength={100} required />
              </div>
              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-email">Email</label>
                <input id="contact-email" type="email" name="Email" placeholder="you@example.com"
                  autoComplete="email" maxLength={254} required />
              </div>
              <div className="contact-field">
                <label className="contact-label" htmlFor="contact-message">Message</label>
                <textarea id="contact-message" name="Message" rows="6" placeholder="Your message"
                  maxLength={5000} required></textarea>
              </div>
              {/* Honeypot: off-screen, out of the tab order and the a11y tree.
                  The data-* attributes ask password managers (1Password,
                  LastPass, Dashlane, Bitwarden, Proton Pass) not to fill it: a real visitor whose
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
                  data-bwignore="true"
                  data-protonpass-ignore="true"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={sending}>
                Send message
              </button>
            </form>
            <span className="contact-status" role="status">{status}</span>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ContactForm
