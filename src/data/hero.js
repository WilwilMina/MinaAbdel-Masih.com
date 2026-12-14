/* Copy for the hero's "player card" — consumed by Hero.jsx.

   `intro` is a draft for Mina to rewrite in his own words; edit it here and
   nothing else needs to change. Every fact in this file must match bio.js,
   and tests/data/facts.test.js scans it for wording the site has retired. */

export const label = 'PLAYER 1 · RALEIGH, NC · SEEKING SUMMER 2027 INTERNSHIP'

export const intro =
  "CS junior at NC State with a Business minor. I build real-time systems, 3D in the browser, and Java backends, and I've spent four years at a pharmacy counter learning to explain things clearly."

/* Shown as a row of small boxes: label on top, value below. `spoken` is
   optional: what a screen reader says when the value is written in a
   shorthand it would read badly ("#1 / 7,793"). */
export const stats = [
  { label: 'GPA',   value: '4.0'             },
  { label: 'RANK',  value: '#1 / 7,793', spoken: 'Number 1 of 7,793' },
  { label: 'XP',    value: '4 YRS WALGREENS' },
  { label: 'CLASS', value: 'FULL-STACK'      },
]
