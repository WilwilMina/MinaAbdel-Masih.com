/*
  QuestCard — one featured project card in the Projects section.
  Shows the screenshot (or a "coming soon" frame), the category, PLAY or
  CLEARED, the title, a short description and three or four tech tags.
  The title is a button stretched over the whole card; pressing it opens the
  project's detail window and marks the project as explored.
  Props: `project` — one entry from `featured` in data/projects.js.
*/
import PixelIcon from './PixelIcon.jsx'
import { openProject, useProgress } from '../lib/progress.js'
import './QuestCard.css'

function QuestCard({ project }) {
  const { explored } = useProgress()
  const cleared = explored.includes(project.id)

  return (
    <article className={`quest-card${cleared ? ' quest-card--cleared' : ''}`}>
      <div className="quest-shot">
        {project.screenshot ? (
          <img src={project.screenshot} alt={`${project.title} screenshot`} loading="lazy" />
        ) : (
          <span className="quest-shot-empty" aria-hidden="true">SCREENSHOT COMING SOON</span>
        )}
      </div>

      <div className="quest-body">
        <div className="quest-meta">
          <span className="quest-category">{project.category}</span>
          <span className="quest-status">
            <PixelIcon name={cleared ? 'star' : 'play'} /> {cleared ? 'CLEARED' : 'PLAY'}
          </span>
        </div>

        <h3 className="quest-title">
          <button type="button" className="quest-open" onClick={() => openProject(project.id)}>
            {project.title}
          </button>
        </h3>

        <p className="quest-desc">{project.desc}</p>

        <ul className="quest-tags">
          {project.cardTags.map((tag) => (
            <li className="tag" key={tag}>{tag}</li>
          ))}
        </ul>
      </div>
    </article>
  )
}

export default QuestCard
