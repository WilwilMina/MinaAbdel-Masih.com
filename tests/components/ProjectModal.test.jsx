/* ProjectModal: the one native <dialog> that shows whichever project the
   progress store has open. Opening goes through the real store; nothing is
   mocked except the dialog methods below.

   jsdom has HTMLDialogElement but no showModal() or close(). The stand-ins
   toggle the `open` attribute the way a browser does, and close() fires the
   `close` event, which is also what a browser fires after Escape. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProjectModal from '../../src/components/ProjectModal.jsx'
import { allProjects, projectLinks } from '../../src/data/projects.js'
import { openProject, resetProgress, useProgress } from '../../src/lib/progress.js'
import { closeTerminal, openTerminal, secretFor, useSecrets } from '../../src/lib/secrets.js'
import { axeViolations } from '../helpers/axe.js'

const project = (id) => allProjects.find((p) => p.id === id)

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
  HTMLDialogElement.prototype.showModal = vi.fn(function () {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function () {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  })
})
afterEach(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

function renderOpen(id) {
  const store = renderHook(() => useProgress())
  const view = render(<ProjectModal />)
  act(() => openProject(id))
  return { store, ...view, dialog: screen.getByRole('dialog', { name: project(id).title }) }
}

const heading = (dialog, name) => within(dialog).queryByRole('heading', { name })

describe('ProjectModal', () => {
  // Catches the modal popping open on page load, or labelled by nothing.
  it('stays closed until a project opens, then shows it titled by its heading', () => {
    const { container } = render(<ProjectModal />)
    const dialog = container.querySelector('dialog')
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled()

    act(() => openProject('clarity'))

    expect(dialog.hasAttribute('open')).toBe(true)
    const title = document.getElementById(dialog.getAttribute('aria-labelledby'))
    expect(title.tagName).toMatch(/^H[1-6]$/)
    expect(title.textContent).toBe(project('clarity').title)
  })

  it('shows every section of a featured project with its full stack', () => {
    const clarity = project('clarity')
    const { dialog } = renderOpen('clarity')

    for (const name of [/what it is/i, /what i built/i, /the hard part/i, /dev note/i, /stack/i]) {
      expect(heading(dialog, name), String(name)).not.toBeNull()
    }
    for (const text of [clarity.kicker, clarity.desc, clarity.hardPart, clarity.devNote, ...clarity.tags]) {
      expect(within(dialog).getAllByText(text, { exact: false }).length, text).toBeGreaterThan(0)
    }
  })

  // Catches the Civic's clue to its easter egg being dropped, spelling out
  // the answer, or leaking onto projects that have no clue.
  it("shows the Civic's hint under the hard part, and no hint for a project without one", () => {
    const civic = project('civic')
    const { dialog, unmount } = renderOpen('civic')

    const hint = dialog.querySelector('.project-modal-hint')
    expect(hint.textContent).toBe(civic.hint)
    expect(hint.textContent).not.toMatch(/type|vroom|1\D?3\D?4\D?2/i)
    expect(hint.previousElementSibling.textContent).toBe(civic.hardPart)
    // "That number" must still be on screen just above, and still work.
    expect(civic.hardPart).toMatch(/1-3-4-2/)
    expect(secretFor('1-3-4-2')).toBe('civic')

    unmount()
    act(() => resetProgress())
    expect(renderOpen('clarity').dialog.querySelector('.project-modal-hint')).toBeNull()
  })

  // Catches a link that opens in the same tab or leaks window.opener.
  it('links the repo and live demo in a new tab', () => {
    const civic = project('civic')
    const { dialog } = renderOpen('civic')

    const links = within(dialog).getAllByRole('link')
    expect(links.map((a) => ({ label: a.textContent.trim(), url: a.getAttribute('href') }))).toEqual(projectLinks(civic))
    expect(within(dialog).getByRole('link', { name: 'Live demo' }).getAttribute('href')).toBe(civic.demo)
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toMatch(/\bnoopener\b/)
      expect(a.getAttribute('rel')).toMatch(/\bnoreferrer\b/)
    }
  })

  // The owner never wrote these for side quests; empty headings would show.
  it('shows no build list, hard part or dev note for a side quest', () => {
    const { dialog } = renderOpen('rooted')

    expect(heading(dialog, /what it is/i)).not.toBeNull()
    expect(heading(dialog, /what i built/i)).toBeNull()
    expect(heading(dialog, /the hard part/i)).toBeNull()
    expect(heading(dialog, /dev note/i)).toBeNull()
  })

  // Catches a dead "#" link, the window staying open over Contact after the
  // jump, or keyboard focus being left behind on <body> once the window
  // (and the link inside it) is gone.
  it('points a private course project at Contact; following that link closes the window and then focuses Contact', async () => {
    render(<section id="contact" tabIndex={-1} aria-label="Contact" />)
    const { dialog } = renderOpen('ugrep')
    const links = within(dialog).getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0].textContent).toMatch(/Source available on request/)
    expect(links[0].getAttribute('href')).toBe('#contact')

    await userEvent.click(links[0])
    // Flush the zero-delay timer that hands focus over.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(dialog.hasAttribute('open')).toBe(false)
    expect(document.activeElement).toBe(document.getElementById('contact'))
  })

  // The project may have been opened from the secret terminal, which covers
  // the whole page. Catches the terminal staying open over Contact, so the
  // jump the link promises happens out of sight.
  it('following "Source available on request" also closes the secret terminal', async () => {
    const secrets = renderHook(() => useSecrets())
    act(() => openTerminal())
    try {
      const { store, dialog } = renderOpen('access-control')

      await userEvent.click(within(dialog).getByRole('link', { name: /Source available on request/ }))

      expect(secrets.result.current.terminalOpen).toBe(false)
      expect(store.result.current.openId).toBeNull()
    } finally {
      act(() => closeTerminal())
    }
  })

  // The button only clears the store; the dialog closing proves the store ->
  // dialog effect, which is also how anything else (the terminal) closes it.
  it('the Close button closes the dialog and the open project', async () => {
    const { store, dialog } = renderOpen('apt')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

    expect(dialog.hasAttribute('open')).toBe(false)
    expect(store.result.current.openId).toBeNull()
  })

  // A click on the <dialog> element itself is a click on its backdrop.
  // Catches the target check being dropped, which would close the window on
  // every click inside it (selecting text, missing a link).
  it('closes on a backdrop click but not on a click inside the window', async () => {
    const { dialog } = renderOpen('apt')

    await userEvent.click(within(dialog).getByText(project('apt').desc))
    expect(dialog.hasAttribute('open')).toBe(true)

    await userEvent.click(dialog)
    expect(dialog.hasAttribute('open')).toBe(false)
  })

  // Escape closes a native dialog without going through the Close button;
  // without this the store would still think the project is open.
  it("clears the open project when the dialog closes on its own (Escape)", () => {
    const { store, dialog } = renderOpen('apt')

    act(() => dialog.close())

    expect(store.result.current.openId).toBeNull()
  })

  it('has no axe violations while showing a featured project', async () => {
    const { container } = renderOpen('clarity')

    expect(await axeViolations(container)).toEqual([])
  })
})
