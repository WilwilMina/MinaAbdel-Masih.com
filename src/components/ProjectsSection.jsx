/*
  ProjectsSection — two tiers, both driven by data/projects.js:
    Tier 1 (featured): large alternating image/content rows, each rendered via
      <FeaturedProject /> (its overlay button and repo logic live there).
    Tier 2 (other): compact card grid rendered via <ProjectCard />.
  No props.
  Section + Tier 1 styles live in Projects.css; card styles in ProjectCard.css.
*/
import { tier1, tier2 } from '../data/projects.js'
import FeaturedProject from './FeaturedProject.jsx'
import ProjectCard from './ProjectCard.jsx'
import './Projects.css'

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
            Things I've built, roughly in order of how much caffeine they required.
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
