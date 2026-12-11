/*
  ScoreHud — the slim scoreboard row inside the nav: "PROJECTS EXPLORED", one
  block per project (amber once opened), the count, and a hint. When every
  project has been opened, the hint becomes a button that reopens the bonus
  banner. On phones CSS shrinks it to "PROJECTS 2 / 10".
  Reads the progress store; no props.
*/
import { showBonus, useProgress } from '../lib/progress.js'
import './ScoreHud.css'

function ScoreHud() {
  const { count, total, complete } = useProgress()

  return (
    <div className="hud" role="group" aria-label="Scoreboard">
      <span className="hud-label">
        PROJECTS<span className="hud-wide"> EXPLORED</span>
      </span>

      {/* The blocks repeat what the count says, so they are decoration. */}
      <span className="hud-segs" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span className={`hud-seg${i < count ? ' hud-seg--on' : ''}`} key={i}></span>
        ))}
      </span>

      <span className="hud-count" aria-live="polite">
        {count} / {total}
        <span className="visually-hidden"> projects explored</span>
      </span>

      {complete ? (
        <button type="button" className="hud-bonus" onClick={showBonus}>
          BONUS UNLOCKED
        </button>
      ) : (
        <span className="hud-hint hud-wide">· open them all for a bonus</span>
      )}
    </div>
  )
}

export default ScoreHud
