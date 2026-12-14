/*
  PatchNotes — the site's version history, as a game's patch notes: one line
  per version, newest first, just above the footer. Small on purpose; it is
  a detail for the curious, not a main section.

  The versions come from data/changelog.js. A version without a date shows
  its number alone. A note marked `needs: 'guestbook'` is left out while the
  guestbook is switched off (lib/guestbook.js), so the notes never mention
  something the visitor cannot see.

  No props.
*/
import { changelog } from '../data/changelog.js'
import { guestbookUrl } from '../lib/guestbook.js'
import './PatchNotes.css'

function PatchNotes() {
  const guestbookOn = guestbookUrl() !== null

  const sentence = (notes) =>
    `${notes
      .filter((note) => typeof note === 'string' || note.needs !== 'guestbook' || guestbookOn)
      .map((note) => (typeof note === 'string' ? note : note.text))
      .join(', ')}.`

  return (
    <section id="patch-notes" className="patch-notes" aria-labelledby="patch-notes-title">
      <div className="patch-notes-inner">
        <h2 className="patch-notes-title" id="patch-notes-title">PATCH NOTES</h2>
        <ul className="patch-notes-list">
          {changelog.map((entry) => (
            <li className="patch-notes-entry" key={entry.version}>
              <span className="patch-notes-version">
                {entry.version}
                {entry.date && ` · ${entry.date}`}
              </span>
              <span className="patch-notes-text">{sentence(entry.notes)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default PatchNotes
