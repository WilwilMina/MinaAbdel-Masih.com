/* CrashScreen: what a visitor sees if the page itself fails to render. It
   must still say whose site this is and how to reach him, all read from the
   profile (swapped for tests/fixtures/profile.js to prove it is read, not
   typed in), plus a way to reload.

   The last describe loads src/main.jsx itself with an App that throws, to
   prove the outer boundary there shows this screen instead of a blank page.
   main.jsx mounts into #root on import, outside Testing Library's render,
   so that test makes the #root and removes it afterwards. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import CrashScreen from '../../src/components/CrashScreen.jsx'
import { axeViolations } from '../helpers/axe.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/App.jsx', () => ({
  default: () => {
    throw new Error('App failed to render')
  },
}))

/* A link that opens in a new tab without leaking window.opener. */
const newTabHref = (name) => {
  const link = screen.getByRole('link', { name })
  expect(link.getAttribute('target')).toBe('_blank')
  expect(link.getAttribute('rel')).toMatch(/\bnoopener\b/)
  expect(link.getAttribute('rel')).toMatch(/\bnoreferrer\b/)
  return link.getAttribute('href')
}

describe('CrashScreen', () => {
  // Catches a hard-coded name: the fixture's name can only come from bio.js.
  it("names the site's owner in its one heading", () => {
    render(<CrashScreen />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Test Person')
  })

  // Catches a typed-in address or link (the fixture's fake ones can only
  // come from bio.js), or a new-tab link that leaks window.opener.
  it("links the profile's email, resume, LinkedIn and GitHub", () => {
    render(<CrashScreen />)

    expect(screen.getByRole('link', { name: 'person@test.example' }).getAttribute('href')).toBe(
      'mailto:person@test.example'
    )
    expect(newTabHref(/resume/i)).toBe('/files/test-resume.pdf')
    expect(newTabHref(/linkedin/i)).toBe('https://linkedin.example/in/test-person')
    expect(newTabHref(/github/i)).toBe('https://github.example/test-person')
  })

  // Catches the way back being dropped: the screen would be a dead end.
  it('offers a reload link to the home page', () => {
    render(<CrashScreen />)

    expect(screen.getByRole('link', { name: /reload/i }).getAttribute('href')).toBe('/')
  })

  it('has no axe violations', async () => {
    const { container } = render(<CrashScreen />)

    expect(await axeViolations(container)).toEqual([])
  })
})

describe('main.jsx when App fails to render', () => {
  // React in development re-throws the render error to the window too; only
  // that expected one is swallowed, so any other error still shows.
  const swallowExpected = (event) => {
    if (event.error?.message === 'App failed to render') event.preventDefault()
  }

  afterEach(() => {
    window.removeEventListener('error', swallowExpected)
    document.getElementById('root')?.remove()
    vi.restoreAllMocks()
  })

  // Catches the outer boundary being removed from main.jsx, or given no
  // fallback: the visitor would get a blank dark page.
  it('shows the crash screen in #root instead of a blank page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.addEventListener('error', swallowExpected)
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)

    await act(async () => {
      await import('../../src/main.jsx')
    })

    expect(root.querySelector('h1')?.textContent).toBe('Test Person')
    expect(root.querySelector('a[href="mailto:person@test.example"]')).not.toBeNull()
  })
})
