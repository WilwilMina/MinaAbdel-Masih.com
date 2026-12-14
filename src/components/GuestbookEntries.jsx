/*
  GuestbookEntries — the list half of the guestbook: the approved entries,
  newest first, or one line saying they are loading, could not be loaded, or
  that there are none yet. Rendered by Guestbook.jsx.

  Props: `entries`, which is 'loading', 'failed', or the list from
  lib/guestbook.js ([{ name, message, date }]).

  Only the first few show; a "Show all N entries" button reveals the rest
  and hands keyboard focus to the first newly shown entry, so it is not lost
  when the button disappears.

  Everything a visitor wrote is rendered as plain text. A name sits in <bdi>
  so right-to-left characters in it cannot reorder the date printed next to
  it.
*/
import { useEffect, useRef, useState } from 'react'

// How many entries show before the "Show all" button.
const FIRST_SHOWN = 6

/* "2026-12-14T..." -> "Dec 2026". Anything unreadable -> "". Read as UTC so
   the month does not depend on where the visitor is. */
function monthAndYear(iso) {
  const date = new Date(iso)
  if (!iso || Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function GuestbookEntries({ entries }) {
  const [showAll, setShowAll] = useState(false)
  const firstRevealed = useRef(null)

  useEffect(() => {
    if (showAll) firstRevealed.current?.focus()
  }, [showAll])

  if (entries === 'loading') return <p className="guestbook-note">Loading entries...</p>
  if (entries === 'failed') {
    return <p className="guestbook-note">The entries could not be loaded right now. You can still sign.</p>
  }
  if (entries.length === 0) return <p className="guestbook-note">No entries yet. Be the first to sign.</p>

  const shown = showAll ? entries : entries.slice(0, FIRST_SHOWN)

  return (
    <div>
      <ul className="guestbook-list">
        {shown.map((entry, i) => {
          const when = monthAndYear(entry.date)
          const revealed = showAll && i === FIRST_SHOWN
          return (
            <li
              className="guestbook-entry"
              // The list never reorders and its items hold no state.
              key={`${i}-${entry.date}`}
              ref={revealed ? firstRevealed : undefined}
              tabIndex={revealed ? -1 : undefined}
            >
              <p className="guestbook-message">{entry.message}</p>
              <p className="guestbook-by">
                <bdi>{entry.name || 'Anonymous'}</bdi>
                {when && ` · ${when}`}
              </p>
            </li>
          )
        })}
      </ul>
      {entries.length > FIRST_SHOWN && !showAll && (
        <button type="button" className="btn btn-outline guestbook-more" onClick={() => setShowAll(true)}>
          Show all {entries.length} entries
        </button>
      )}
    </div>
  )
}

export default GuestbookEntries
