/*
  CivicDriveBy — an easter egg: a small pixel-art Honda Civic that drives
  across the bottom of the screen once. Mounted once in App.jsx. No props.

  It appears each time lib/secrets.js counts a new drive (the visitor typed
  the Civic's firing order, "1342", or "vroom" in the chat), and removes
  itself when it has crossed the screen. Under reduced motion it is never
  drawn at all; the chat's reply still shows.

  Purely decoration: hidden from screen readers, and clicks pass through it.
  Drawn as SVG rectangles from the rows below ("X" is a filled pixel), the
  same way as Logo.jsx.
*/
import { useEffect, useState } from 'react'
import { toRects } from '../lib/pixels.js'
import { useSecrets } from '../lib/secrets.js'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion.js'
import './CivicDriveBy.css'

// A sedan seen from the side, facing right: boot, cabin with two windows,
// bonnet, and two wheels.
const CAR = [
  '.................XXXXXXXXXXXXXX.................',
  '...............XXXXXXXXXXXXXXXXXX...............',
  '..............XXX.......XX........XXX...........',
  '.............XXX........XX.........XXX..........',
  '............XXX.........XX..........XXX.........',
  '...XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX...',
  '..XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.',
  '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  '.XXXXXX...XX...XXXXXXXXXXXXXXXXXX...XX...XXXXXXX',
  '..XXXX...XXXX..XXXXXXXXXXXXXXXXXX..XXXX...XXXXXX',
  '........XX..XX..XXXXXXXXXXXXXXXX..XX..XX........',
  '........XX..XX....................XX..XX........',
  '.........XXXX......................XXXX.........',
  '..........XX........................XX..........',
]

// The headlight (front, right) and the tail light (back, left), in amber.
const LIGHTS = [
  { x: 45, y: 7, width: 3, height: 2 },
  { x: 1, y: 7, width: 2, height: 2 },
]

const WIDTH = CAR[0].length
const HEIGHT = CAR.length
const BODY = toRects(CAR)

function CivicDriveBy() {
  const { drives } = useSecrets()
  const reducedMotion = usePrefersReducedMotion()
  // The drive currently on screen, or 0 when the road is empty.
  const [showing, setShowing] = useState(0)

  useEffect(() => {
    if (drives > 0) setShowing(drives)
  }, [drives])

  // Under reduced motion a drive is skipped, not saved for later: otherwise
  // a car would set off by itself if the visitor switched the setting off.
  useEffect(() => {
    if (reducedMotion && showing) setShowing(0)
  }, [reducedMotion, showing])

  if (!showing || reducedMotion) return null

  return (
    <svg
      // A new key for each drive restarts the animation.
      key={showing}
      className="civic-drive"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      onAnimationEnd={() => setShowing(0)}
    >
      {BODY.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height="1" />
      ))}
      {LIGHTS.map((r) => (
        <rect key={`light-${r.x}`} className="civic-light" x={r.x} y={r.y} width={r.width} height={r.height} />
      ))}
    </svg>
  )
}

export default CivicDriveBy
