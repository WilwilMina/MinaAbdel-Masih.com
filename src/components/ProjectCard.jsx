/*
  ProjectCard — compact card for the Tier 2 "Other Projects" grid.
  Props: project — one entry from data/projects.js
         ({ title, desc, image, alt, tags, github?, locked? }).
  Folder icon top-left; what the top-right corner offers comes from
  repoStatus(): a GitHub link, a lock linking to Contact for a private course
  project, or a disabled placeholder when there is no repo to link yet.
*/
import { repoStatus } from '../data/projects.js'
import './ProjectCard.css'

function ProjectCard({ project }) {
  const { title, desc, image, alt, tags } = project
  const repo = repoStatus(project)

  return (
    <article className="project-card">
      <div className="project-card-top">
        <i className="fa-solid fa-folder-open card-folder" aria-hidden="true"></i>

        {repo.kind === 'private' && (
          <a
            className="card-lock"
            href="#contact"
            aria-label={`${title} — source available on request, get in touch`}
            title="Source available on request"
          >
            <i className="fa-solid fa-lock" aria-hidden="true"></i>
          </a>
        )}
        {repo.kind === 'public' && (
          <a
            className="card-github"
            href={repo.url}
            aria-label={`View ${title} on GitHub`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <i className="fa-brands fa-github" aria-hidden="true"></i>
          </a>
        )}
        {repo.kind === 'unpublished' && (
          <span className="card-github disabled" aria-label="Repository coming soon" title="Coming soon">
            <i className="fa-brands fa-github" aria-hidden="true"></i>
          </span>
        )}
      </div>

      <div className="project-card-media">
        <img src={image} alt={alt} loading="lazy" />
      </div>

      <h4 className="project-card-title">{title}</h4>
      <p className="project-card-desc">{desc}</p>

      <ul className="stack-tags">
        {tags.map((tag) => (
          <li className="tag" key={tag}>{tag}</li>
        ))}
      </ul>

      {/* Course projects: point recruiters at Contact rather than a dead link. */}
      {repo.kind === 'private' && (
        <a className="card-private-note" href="#contact">
          <i className="fa-solid fa-lock" aria-hidden="true"></i>
          <span>Source available on request</span>
        </a>
      )}
    </article>
  )
}

export default ProjectCard
