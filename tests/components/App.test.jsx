/* App: the page order inside <main>, where the once-per-page overlays
   (achievement banner, project modal) sit around it, and no background
   particle canvas.

   Every child component is replaced by an empty marker so this stays fast and
   needs no IntersectionObserver, matchMedia or WebGL stubs. Only the order
   and presence of the sections is under test here; each section has its own
   file. The exceptions are the two easter-egg overlays (SecretTerminal,
   CivicDriveBy), kept real for the last describe.
   VITE_GUESTBOOK_URL is stubbed per test: App may read it to decide
   whether to mount the guestbook. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import App from '../../src/App.jsx'
import { closeTerminal, driveBy, openTerminal } from '../../src/lib/secrets.js'

const { marker } = vi.hoisted(() => ({
  marker: (name) => async () => {
    const { createElement } = await import('react')
    return { default: () => createElement('div', { 'data-block': name }) }
  },
}))

vi.mock('../../src/components/Nav.jsx', marker('Nav'))
vi.mock('../../src/components/Hero.jsx', marker('Hero'))
vi.mock('../../src/components/QuoteBox.jsx', marker('QuoteBox'))
vi.mock('../../src/components/ProjectsSection.jsx', marker('ProjectsSection'))
vi.mock('../../src/components/SkillsSection.jsx', marker('SkillsSection'))
vi.mock('../../src/components/AboutSection.jsx', marker('AboutSection'))
vi.mock('../../src/components/ContactForm.jsx', marker('ContactForm'))
vi.mock('../../src/components/Guestbook.jsx', marker('Guestbook'))
vi.mock('../../src/components/PatchNotes.jsx', marker('PatchNotes'))
vi.mock('../../src/components/Footer.jsx', marker('Footer'))
vi.mock('../../src/components/ChatWidget.jsx', marker('ChatWidget'))
vi.mock('../../src/components/Achievement.jsx', marker('Achievement'))
vi.mock('../../src/components/ProjectModal.jsx', marker('ProjectModal'))

const mainOrder = (container) =>
  [...container.querySelectorAll('main [data-block]')].map((el) => el.dataset.block)

describe('App', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // With a guestbook address set, Guestbook is on the page whichever way App
  // decides it (always mounted and hiding itself, or mounted only when set).
  it('orders the page Hero, quote, Projects, Skills, About, Contact, Guestbook, Patch notes', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', 'https://script.google.com/macros/s/TEST/exec')

    const { container } = render(<App />)

    expect(mainOrder(container)).toEqual([
      'Hero', 'QuoteBox', 'ProjectsSection', 'SkillsSection', 'AboutSection', 'ContactForm', 'Guestbook', 'PatchNotes',
    ])
  })

  // Catches the patch notes being tied to the guestbook address. Guestbook
  // is left out of the comparison: with the markers standing in, App may
  // mount it (it would hide itself) or not.
  it('still ends main with the patch notes, right after Contact, when no guestbook address is set', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', undefined)

    const { container } = render(<App />)

    expect(mainOrder(container).filter((block) => block !== 'Guestbook')).toEqual([
      'Hero', 'QuoteBox', 'ProjectsSection', 'SkillsSection', 'AboutSection', 'ContactForm', 'PatchNotes',
    ])
  })

  // Catches the modal or banner being dropped, mounted twice, or nested in <main>.
  // Only the markers and <main> are listed: the two easter-egg overlays are
  // real components here (see the next describe) and draw their own markup.
  it('mounts Nav, the achievement banner, main, Footer, ChatWidget and the project modal, in that order', () => {
    const { container } = render(<App />)

    const top = [...container.querySelectorAll(':scope > [data-block], :scope > main')].map(
      (el) => el.dataset.block ?? el.tagName.toLowerCase()
    )
    expect(top).toEqual(['Nav', 'Achievement', 'main', 'Footer', 'ChatWidget', 'ProjectModal'])
  })

  it('no longer draws the particle background canvas', () => {
    const { container } = render(<App />)

    expect(container.querySelector('canvas')).toBeNull()
  })
})

/* SecretTerminal and CivicDriveBy are left real: they are what the easter
   eggs need App to mount, and each draws nothing until its store says so.
   This file never resets modules, so the store imported above is the same
   instance App's components read. The dialog stand-ins match
   ProjectModal.test.jsx. */
describe('App easter-egg overlays', () => {
  beforeEach(() => {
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

  // Catches SecretTerminal not being mounted (sudo and the logo would flip
  // the store and nothing would appear), mounted twice, or put inside <main>.
  it('mounts the secret terminal once, outside main: openTerminal() shows the SECRET MODE UNLOCKED dialog', () => {
    const { container } = render(<App />)

    act(() => openTerminal())

    const dialogs = screen.getAllByRole('dialog', { name: 'SECRET MODE UNLOCKED' })
    expect(dialogs).toHaveLength(1)
    expect(container.querySelector('main').contains(dialogs[0])).toBe(false)
    act(() => closeTerminal())
  })

  // Catches CivicDriveBy not being mounted, or mounted twice (two cars).
  it('mounts the Civic drive-by once: driveBy() draws one car', () => {
    const { container } = render(<App />)

    act(() => driveBy())

    expect(container.querySelectorAll('svg.civic-drive')).toHaveLength(1)
  })
})
