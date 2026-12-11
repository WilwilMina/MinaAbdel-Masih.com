/*
  Logo — the pixel-art CRT monitor with "MA" on its screen.
  Drawn inline as SVG rectangles on a 16 x 13 grid, so it stays sharp at any
  size and needs no image file. It is decoration: whatever it sits beside
  (the MINA.EXE wordmark in the nav) carries the name for screen readers.
  Props: `className` (optional) to size or place it; defaults to the nav size.
*/
import './Logo.css'

// X is a filled pixel.
const MONITOR = [
  'XXXXXXXXXXXXXXXX',
  'X..............X',
  'X.XXXXXXXXXXXX.X',
  'X.X..........X.X',
  'X.X..........X.X',
  'X.X..........X.X',
  'X.X..........X.X',
  'X.X..........X.X',
  'X.XXXXXXXXXXXX.X',
  'X..........XX..X',
  'XXXXXXXXXXXXXXXX',
  '.....XXXXXX.....',
  '...XXXXXXXXXX...',
]

// The two letters on the screen, each placed by its top-left pixel. The M is
// five pixels wide on purpose: at three pixels wide it is the same shape as
// an H, and the logo read "HA".
const LETTERS = [
  { col: 3, row: 4, rows: ['X...X', 'XX.XX', 'X.X.X', 'X...X'] }, // M
  { col: 9, row: 4, rows: ['.X.', 'X.X', 'XXX', 'X.X'] },         // A
]

/* Turns rows of pixels into one rectangle per horizontal run, so the SVG
   carries a few dozen rects instead of one per pixel. */
function toRects(rows, col = 0, row = 0) {
  return rows.flatMap((line, y) =>
    [...line.matchAll(/X+/g)].map((run) => ({
      x: col + run.index,
      y: row + y,
      width: run[0].length,
    }))
  )
}

const MONITOR_RECTS = toRects(MONITOR)
const LETTER_RECTS = LETTERS.flatMap((letter) => toRects(letter.rows, letter.col, letter.row))

function Logo({ className = '' }) {
  return (
    <svg
      className={`crt-logo ${className}`.trim()}
      viewBox="0 0 16 13"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {MONITOR_RECTS.map((r) => (
        <rect className="crt-logo-monitor" key={`m${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height="1" />
      ))}
      {LETTER_RECTS.map((r) => (
        <rect className="crt-logo-letter" key={`l${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height="1" />
      ))}
    </svg>
  )
}

export default Logo
