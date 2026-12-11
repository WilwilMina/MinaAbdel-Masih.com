/*
  PixelIcon — small arrow glyphs drawn as pixel rectangles.
  Used in place of the ▶ and ▼ characters, which phones often swap for
  colour emoji. Takes the colour of the surrounding text.
  Props: `name` ('play' or 'down'), `className` (optional).
  Always decorative: hidden from screen readers.
*/
import './PixelIcon.css'

// Each row is [x, width]; rows are one pixel tall, stacked from the top.
const SHAPES = {
  play: { width: 4, rows: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 3], [0, 2], [0, 1]] },
  down: { width: 7, rows: [[0, 7], [1, 5], [2, 3], [3, 1]] },
}

function PixelIcon({ name, className = '' }) {
  const shape = SHAPES[name]
  if (!shape) return null

  return (
    <svg
      className={`pixel-icon ${className}`.trim()}
      viewBox={`0 0 ${shape.width} ${shape.rows.length}`}
      style={{ '--icon-ratio': shape.width / shape.rows.length }}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {shape.rows.map(([x, width], y) => (
        <rect key={y} x={x} y={y} width={width} height="1" />
      ))}
    </svg>
  )
}

export default PixelIcon
