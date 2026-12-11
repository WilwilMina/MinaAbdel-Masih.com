/*
  ProjectsSection — the Projects section, driven by data/projects.js:
    four featured cards in a 2 x 2 grid (<QuestCard />), then
    six side quests as a two-column list (<SideQuest />).
  Every card and row opens the same detail window, <ProjectModal />, which
  is mounted once in App.jsx rather than here.
  No props. Section layout lives in Projects.css.
*/
import { featured, sideQuests } from '../data/projects.js'
import QuestCard from './QuestCard.jsx'
import SideQuest from './SideQuest.jsx'
import './Projects.css'

function ProjectsSection() {
  return (
    <section id="projects" className="section-frosted">
      <div className="section-inner">
        <header className="projects-head">
          <span className="eyebrow">LEVEL SELECT</span>
          <h2 className="section-title">PROJECTS</h2>
          <p className="projects-hint">Open a project to see the details.</p>
        </header>

        <div className="quest-grid">
          {featured.map((project) => (
            <QuestCard key={project.id} project={project} />
          ))}
        </div>

        <h3 className="side-quests-title">SIDE QUESTS</h3>
        <ul className="side-quests">
          {sideQuests.map((project) => (
            <SideQuest key={project.id} project={project} />
          ))}
        </ul>
      </div>
    </section>
  )
}

export default ProjectsSection
