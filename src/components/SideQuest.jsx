/*
  SideQuest — one row in the side-quest list: an arrow, the title and a
  one-line summary. The whole row is a button that opens the project's detail
  window; once opened, the row shows CLEARED.
  Props: `project` — one entry from `sideQuests` in data/projects.js.
*/
import PixelIcon from './PixelIcon.jsx'
import { openProject, useProgress } from '../lib/progress.js'
import './SideQuest.css'

function SideQuest({ project }) {
  const { explored } = useProgress()
  const cleared = explored.includes(project.id)

  return (
    <li className="side-quest">
      <button type="button" className="side-quest-open" onClick={() => openProject(project.id)}>
        <PixelIcon name="play" className="side-quest-arrow" />
        <span className="side-quest-text">
          <span className="side-quest-title">{project.title}</span>
          <span className="side-quest-summary">{project.summary}</span>
        </span>
        {cleared && (
          <span className="side-quest-cleared">
            <PixelIcon name="star" /> CLEARED
          </span>
        )}
      </button>
    </li>
  )
}

export default SideQuest
