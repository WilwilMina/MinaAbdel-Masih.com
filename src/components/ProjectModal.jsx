/*
  ProjectModal — the project detail window. Mounted once (in App.jsx); it
  shows whichever project the progress store has open, so cards, list rows
  and anything else can open it by calling openProject(id).
  It is a native <dialog> opened with showModal(), so the browser keeps
  keyboard focus inside it, closes it on Escape and hands focus back to
  whatever opened it.
  Sections appear only when the project has that field: side quests have no
  "What I built", "The hard part" or "Dev note". An optional `hint` shows as
  a small muted line under the hard part.
  No props.
*/
import { useLayoutEffect, useRef } from 'react'
import { allProjects, projectLinks } from '../data/projects.js'
import { closeProject, useProgress } from '../lib/progress.js'
import { closeTerminal } from '../lib/secrets.js'
import './ProjectModal.css'

function ProjectModal() {
  const dialogRef = useRef(null)
  const { openId, bonusOpen } = useProgress()
  const project = allProjects.find((p) => p.id === openId)

  // Keep the dialog in step with the store. Closing it here fires the
  // dialog's own "close" event, the same one Escape fires. A layout effect,
  // so the dialog is already closed (and the page behind it usable again)
  // by the time other components' effects run, such as the achievement
  // banner taking focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (openId && !dialog.open) dialog.showModal()
    else if (!openId && dialog.open) dialog.close()
  }, [openId])

  // A click that lands on the dialog element itself is a click on the
  // backdrop: the content fills the whole window. The press must start there
  // too, so selecting text and letting go outside does not close the window.
  const pressedBackdrop = useRef(false)
  const notePress = (event) => {
    pressedBackdrop.current = event.target === event.currentTarget
  }
  const closeOnBackdrop = (event) => {
    if (pressedBackdrop.current && event.target === event.currentTarget) closeProject()
    pressedBackdrop.current = false
  }

  // For private course work: close the window, then put keyboard focus on
  // the Contact section the link scrolls to. The timer lets the dialog give
  // focus back to the card first, so this is the last word.
  const goToContact = () => {
    // The project may have been opened from the secret terminal, which
    // covers the page: leave it first, or the jump to Contact is invisible.
    closeTerminal()
    closeProject()
    // If this was the last project, the achievement banner is about to take
    // focus instead; leave it there.
    if (bonusOpen) return
    setTimeout(() => document.getElementById('contact')?.focus({ preventScroll: true }), 0)
  }

  const links = project ? projectLinks(project) : []

  return (
    <dialog
      ref={dialogRef}
      className="project-modal"
      aria-labelledby="project-modal-title"
      onClose={closeProject}
      onMouseDown={notePress}
      onClick={closeOnBackdrop}
    >
      {project && (
        <div className="project-modal-inner">
          <header className="project-modal-head">
            <div>
              {project.kicker && <p className="project-modal-kicker">{project.kicker}</p>}
              <h2 id="project-modal-title" className="project-modal-title">{project.title}</h2>
            </div>
            <button type="button" className="project-modal-close" onClick={closeProject}>
              Close
            </button>
          </header>

          <section className="project-modal-section">
            <h3>What it is</h3>
            <p>{project.desc}</p>
          </section>

          {project.built && (
            <section className="project-modal-section">
              <h3>What I built</h3>
              <ul className="project-modal-built">
                {project.built.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {project.hardPart && (
            <section className="project-modal-section">
              <h3>The hard part</h3>
              <p>{project.hardPart}</p>
              {project.hint && <p className="project-modal-hint">{project.hint}</p>}
            </section>
          )}

          {project.devNote && (
            <section className="project-modal-section project-modal-note">
              <h3>Dev note</h3>
              <p>{project.devNote}</p>
            </section>
          )}

          <section className="project-modal-section">
            <h3>Stack</h3>
            <ul className="project-modal-stack">
              {project.tags.map((tag) => (
                <li className="tag" key={tag}>{tag}</li>
              ))}
            </ul>
          </section>

          <div className="project-modal-links">
            {links.map((link, index) => (
              <a
                key={link.url}
                href={link.url}
                className={`btn ${index === 0 ? 'btn-primary' : 'btn-outline'}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-describedby="project-modal-newtab"
              >
                {link.label}
              </a>
            ))}
            {/* Course work: point at Contact rather than a dead link. */}
            {project.locked && (
              <a href="#contact" className="btn btn-outline" onClick={goToContact}>
                Source available on request
              </a>
            )}
          </div>
          {links.length > 0 && (
            <span id="project-modal-newtab" className="visually-hidden">Opens in a new tab</span>
          )}
        </div>
      )}
    </dialog>
  )
}

export default ProjectModal
