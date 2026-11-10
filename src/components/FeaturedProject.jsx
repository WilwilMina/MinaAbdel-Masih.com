/*
  FeaturedProject — one Tier 1 row in the Projects section: the screenshot
  with an overlay button on the left (or right, when project.reverse), and
  kicker, title, description and stack tags beside it.
  Props:
    project (object) — one entry from tier1 in data/projects.js
  What the overlay button offers (GitHub link, lock pointing to Contact, or a
  disabled placeholder) comes from repoStatus() in data/projects.js. The
  overlay shows on hover, on keyboard focus inside the image, and always on
  touch devices. Styles live in Projects.css.
*/
import { repoStatus } from '../data/projects.js'

function FeaturedProject({ project }) {
  const repo = repoStatus(project)

  return (
    <article className={`project ${project.reverse ? 'project--reverse' : ''}`}>
      <div className="project-media">
        <img src={project.image} alt={project.alt} loading="lazy" />
        <div className="project-overlay">
          {repo.kind === 'public' && (
            <a
              href={repo.url}
              className="overlay-btn"
              aria-label={`View ${project.title} on GitHub`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="fa-brands fa-github" aria-hidden="true"></i>
            </a>
          )}
          {/* Course projects: point recruiters at Contact rather than a dead link. */}
          {repo.kind === 'private' && (
            <a
              href="#contact"
              className="overlay-btn"
              aria-label={`${project.title} — source available on request, get in touch`}
              title="Source available on request"
            >
              <i className="fa-solid fa-lock" aria-hidden="true"></i>
            </a>
          )}
          {repo.kind === 'unpublished' && (
            <span className="overlay-btn disabled" title="Coming soon" aria-label="Repository coming soon">
              <i className="fa-brands fa-github" aria-hidden="true"></i>
            </span>
          )}
        </div>
      </div>

      <div className="project-content">
        <span className="project-kicker">{project.kicker}</span>
        <h3 className="project-title">{project.title}</h3>
        <p className="project-desc">{project.desc}</p>

        <ul className="stack-tags">
          {project.tags.map((tag) => (
            <li className="tag" key={tag}>{tag}</li>
          ))}
        </ul>
      </div>
    </article>
  )
}

export default FeaturedProject
