/*
  ProjectsSection — two tiers, both driven by data/projects.js:
    Tier 1 (featured): large alternating image/content rows with an overlay
      button on the image — shown on hover, and kept always visible on touch
      devices by the `hover: none` rule in Projects.css.
    Tier 2 (other): compact card grid rendered via <ProjectCard />.
  What the overlay button offers (GitHub link, lock to Contact, or a disabled
  placeholder) comes from repoStatus() in data/projects.js.
  Section + Tier 1 styles live in Projects.css; card styles in ProjectCard.css.
*/
import { tier1, tier2, repoStatus } from '../data/projects.js'
import ProjectCard from './ProjectCard.jsx'
import './Projects.css'

export function FeaturedProject({ project }) {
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
              <i className="fa-brands fa-github"></i>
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
              <i className="fa-solid fa-lock"></i>
            </a>
          )}
          {repo.kind === 'unpublished' && (
            <span className="overlay-btn disabled" title="Coming soon" aria-label="Repository coming soon">
              <i className="fa-brands fa-github"></i>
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

function ProjectsSection() {
  return (
    <section id="projects" className="section-frosted">
      <div className="section-inner">
        <div className="projects-intro">
          <span className="eyebrow">My Work</span>
          <h2 className="section-title">
            Featured <span className="accent-text">Projects</span>
          </h2>
          <p className="projects-subtitle">
            A selection of my work — blending code, creativity, and problem-solving
            into real-world solutions.
          </p>
        </div>

        {/* Tier 1 — featured alternating layout */}
        {tier1.map((project) => (
          <FeaturedProject key={project.id} project={project} />
        ))}

        {/* Tier 2 — other projects card grid */}
        <div className="tier2-intro">
          <h3 className="tier2-heading">Other Projects</h3>
        </div>

        <div className="project-grid">
          {tier2.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default ProjectsSection
