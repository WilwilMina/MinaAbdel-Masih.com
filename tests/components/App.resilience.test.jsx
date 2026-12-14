/* App keeps the portfolio on screen when one of the extras fails to render.

   Every child component is an empty marker, as in App.test.jsx. A marker
   whose name is in `failing` throws while rendering instead, the way a
   broken widget would. Each of the extras App wraps in its own boundary is
   made to fail in turn; the nav and the hero must still be there, and only
   the broken widget may be gone.

   React and the boundary both log the failure, and React in development
   re-throws it to the window as well. console.error is silenced and only
   these expected "failed to render" window errors are swallowed, so the
   test output is not buried and any other error still shows. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import App from '../../src/App.jsx'

const { failing, marker } = vi.hoisted(() => {
  const failing = new Set()
  return {
    failing,
    marker: (name) => async () => {
      const { createElement } = await import('react')
      return {
        default: () => {
          if (failing.has(name)) throw new Error(`${name} failed to render`)
          return createElement('div', { 'data-block': name })
        },
      }
    },
  }
})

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
vi.mock('../../src/components/SecretTerminal.jsx', marker('SecretTerminal'))
vi.mock('../../src/components/CivicDriveBy.jsx', marker('CivicDriveBy'))

const blocks = (container) => [...container.querySelectorAll('[data-block]')].map((el) => el.dataset.block)

const swallowExpected = (event) => {
  if (/failed to render/.test(event.error?.message)) event.preventDefault()
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  window.addEventListener('error', swallowExpected)
})
afterEach(() => {
  window.removeEventListener('error', swallowExpected)
  failing.clear()
  vi.restoreAllMocks()
})

describe('App when one of the extras fails to render', () => {
  // Catches a boundary missing around any one of them: the throw would
  // unmount the whole page (and main.jsx would show the crash screen).
  it.each(['Achievement', 'Guestbook', 'PatchNotes', 'ChatWidget', 'SecretTerminal', 'ProjectModal', 'CivicDriveBy'])(
    'a %s that throws leaves the nav, the hero and every other section on screen',
    (name) => {
      failing.add(name)

      const { container } = render(<App />)

      const shown = blocks(container)
      expect(shown).toEqual(expect.arrayContaining(['Nav', 'Hero', 'ProjectsSection', 'ContactForm', 'Footer']))
      expect(shown).not.toContain(name)
    }
  )
})
