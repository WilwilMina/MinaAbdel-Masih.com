/*
  PixelIcon — small glyphs drawn as pixel rectangles.
  Used in place of characters like ▶ ▼ ★, which phones often swap for colour
  emoji. Takes the colour of the surrounding text.
  Props: `name` ('play', 'down', 'up', 'star' or 'chat'), `className`
  (optional).
  Always decorative: hidden from screen readers.
*/
import { toRects } from '../lib/pixels.js'
import './PixelIcon.css'

// X is a filled pixel.
const SHAPES = {
  play: ['X...', 'XX..', 'XXX.', 'XXXX', 'XXX.', 'XX..', 'X...'],
  down: ['XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  up: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX'],
  // A speech bubble with three dots and a tail.
  chat: ['.XXXXXXX.', 'XXXXXXXXX', 'XX.X.X.XX', 'XXXXXXXXX', '.XXXXXXX.', '..XX.....', '..X......'],
  star: ['...X...', '...X...', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
}

function PixelIcon({ name, className = '' }) {
  const rows = SHAPES[name]
  if (!rows) return null

  const width = rows[0].length
  const height = rows.length

  return (
    <svg
      className={`pixel-icon ${className}`.trim()}
      viewBox={`0 0 ${width} ${height}`}
      style={{ '--icon-ratio': width / height }}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {toRects(rows).map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height="1" />
      ))}
    </svg>
  )
}

export default PixelIcon
