/* App: the page order inside <main>, where the once-per-page overlays
   (achievement banner, project modal) sit around it, and no background
   particle canvas.

   Every child component is replaced by an empty marker so this stays fast and
   needs no IntersectionObserver, matchMedia or WebGL stubs. Only the order
   and presence of the sections is under test here; each section has its own
   file. */
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import App from '../../src/App.jsx'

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
vi.mock('../../src/components/Footer.jsx', marker('Footer'))
vi.mock('../../src/components/ChatWidget.jsx', marker('ChatWidget'))
vi.mock('../../src/components/Achievement.jsx', marker('Achievement'))
vi.mock('../../src/components/ProjectModal.jsx', marker('ProjectModal'))

describe('App', () => {
  it('orders the page Hero, quote, Projects, Skills, About, Contact', () => {
    const { container } = render(<App />)

    const order = [...container.querySelectorAll('main [data-block]')].map((el) => el.dataset.block)
    expect(order).toEqual(['Hero', 'QuoteBox', 'ProjectsSection', 'SkillsSection', 'AboutSection', 'ContactForm'])
  })

  // Catches the modal or banner being dropped, mounted twice, or nested in <main>.
  it('mounts Nav, the achievement banner, main, Footer, ChatWidget and the project modal, in that order', () => {
    const { container } = render(<App />)

    const top = [...container.children].map((el) => el.dataset.block ?? el.tagName.toLowerCase())
    expect(top).toEqual(['Nav', 'Achievement', 'main', 'Footer', 'ChatWidget', 'ProjectModal'])
  })

  it('no longer draws the particle background canvas', () => {
    const { container } = render(<App />)

    expect(container.querySelector('canvas')).toBeNull()
  })
})
