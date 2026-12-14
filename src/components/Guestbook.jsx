/*
  Guestbook — the "sign the guestbook" section: the approved entries
  (<GuestbookEntries />) and a short form to leave a name (optional) and a
  one-line message.

  It only exists when the guestbook is switched on (VITE_GUESTBOOK_URL is
  set; see lib/guestbook.js). Otherwise it renders nothing at all.

  Entries are fetched when the section comes near the screen, not on page
  load, so the first paint never waits on Google. A new entry does not show
  straight away: Mina approves each one in the sheet first, and the form
  says so.

  No props. Owns the entries, the sending state, the status live region and
  the hidden "Website" honeypot that silently drops bots (the same trap the
  contact form uses).
*/
import { useEffect, useRef, useState } from 'react'
import { MAX_MESSAGE, MAX_NAME } from '../data/guestbookLimits.js'
import { fetchEntries, guestbookUrl, signGuestbook } from '../lib/guestbook.js'
import { useNearViewport } from '../lib/useNearViewport.js'
import GuestbookEntries from './GuestbookEntries.jsx'
import './Guestbook.css'

const SIGNED = 'Signed. Your entry shows up here once I approve it.'

// What to say for each reason the script can give for refusing an entry
// (scripts/guestbook.gs). Anything else gets the general line.
const REFUSED = {
  links: 'Links and HTML are not allowed here. Take them out and try again.',
  'too-long': 'That is too long. Keep the message to one line.',
  busy: 'The guestbook is busy right now. Please try again later.',
}
const FAILED = 'That did not go through. Please try again in a minute.'

function GuestbookSection() {
  const sectionRef = useRef(null)
  const near = useNearViewport(sectionRef, true)
  // 'loading', 'failed', or the list of entries.
  const [entries, setEntries] = useState('loading')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!near) return undefined
    let current = true
    fetchEntries()
      .then((list) => current && setEntries(list))
      .catch((error) => {
        console.error('Guestbook error:', error.message)
        if (current) setEntries('failed')
      })
    return () => {
      current = false
    }
  }, [near])

  const succeed = (form) => {
    setStatus(SIGNED)
    form.reset()
    setMessage('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (sending) return
    const form = e.target

    // Honeypot: only bots fill the hidden Website field. Send nothing, but
    // answer exactly like a real success so they get no signal.
    if (form.elements.Website.value) return succeed(form)

    // Spaces alone get past the browser's "required" check.
    if (!message.trim()) return setStatus('Write a message first.')

    setStatus('Signing...')
    setSending(true)
    signGuestbook({ name: form.elements.name.value, message })
      .then(() => succeed(form))
      .catch((error) => {
        console.error('Guestbook error:', error.message)
        setStatus(Object.hasOwn(REFUSED, error.reason) ? REFUSED[error.reason] : FAILED)
      })
      .finally(() => setSending(false))
  }

  return (
    <section id="guestbook" className="section-band" ref={sectionRef} aria-labelledby="guestbook-title">
      <div className="section-inner">
        <header className="guestbook-head">
          <span className="eyebrow">VISITOR LOG</span>
          <h2 className="section-title" id="guestbook-title">GUESTBOOK</h2>
          <p className="guestbook-hint">Leave a line. I read every one before it goes up.</p>
        </header>

        <div className="guestbook-grid">
          <GuestbookEntries entries={entries} />

          <div>
            <form className="guestbook-form" onSubmit={handleSubmit}>
              <div className="guestbook-field">
                <label className="guestbook-label" htmlFor="guestbook-name">Name (optional)</label>
                <input id="guestbook-name" type="text" name="name" autoComplete="name" maxLength={MAX_NAME} />
              </div>
              <div className="guestbook-field">
                <label className="guestbook-label" htmlFor="guestbook-message">Message</label>
                <input
                  id="guestbook-message"
                  type="text"
                  name="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={MAX_MESSAGE}
                  aria-describedby="guestbook-count"
                  autoComplete="off"
                  required
                />
                <span className="guestbook-count" id="guestbook-count">
                  {message.length} / {MAX_MESSAGE}
                  <span className="visually-hidden"> characters used</span>
                </span>
              </div>
              {/* Honeypot: off-screen, out of the tab order and the a11y tree.
                  The data-* attributes ask password managers not to fill it. */}
              <div className="guestbook-trap" aria-hidden="true">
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
                Sign the guestbook
              </button>
            </form>
            <span className="guestbook-status" role="status">{status}</span>
            <p className="guestbook-privacy">
              Approved entries are public, with the name you give. They are kept in a Google Sheet.
              Email me to have yours removed.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Guestbook() {
  return guestbookUrl() ? <GuestbookSection /> : null
}

export default Guestbook
