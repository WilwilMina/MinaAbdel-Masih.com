/* SkillsSection downloads the 3D canvas chunk only once the section comes
   near the viewport (R4), and never on narrow screens or under reduced
   motion (R5). Until then it shows the pill fallback.

   "The chunk is requested" is observed through the mocked
   ./canvas/SkillsCanvas.jsx: its factory runs only when something imports the
   module, i.e. when React.lazy fires the dynamic import(). Each test resets
   the module registry, re-registers the mock and imports SkillsSection
   afresh, so every test gets a fresh lazy() and a fresh factory call to
   count.

   jsdom has no IntersectionObserver or matchMedia:
   - FakeObserver below records each observer's callback, options and targets.
     report(isIntersecting) calls every observer that has a target, with one
     entry per target: { target, isIntersecting, intersectionRatio, ... }.
     Like a real browser, the first report after observe() says "not
     intersecting" before the test says "near".
   - matchMedia is the shared helper (tests/helpers/matchMedia.js), given a
     viewport width so the min-width queries answer like a real window.

   The fake canvas prints the labels it was given and exposes `columns` as
   data-columns: WebGL cannot run here, so what SkillsSection hands the canvas
   is the observable output. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { stubMatchMedia } from '../helpers/matchMedia.js'
import { axeViolations } from '../helpers/axe.js'
import SkillIcon from '../../src/components/SkillIcon.jsx'

const chunkRequested = vi.fn()
const SKILLS_DATA = '../../src/data/skills.js'

/* Registered afresh per test with vi.doMock: a module mocked once with
   vi.mock stays cached across vi.resetModules, so its factory would only
   ever count the first import in the file. */
function mockCanvasChunk({ fails = false } = {}) {
  vi.doMock('../../src/components/canvas/SkillsCanvas.jsx', () => {
    chunkRequested()
    // A throwing factory makes the dynamic import() reject, like a 404'd
    // chunk after a redeploy or a dropped connection. Vitest wraps the error
    // in its own "error when mocking a module" message; the cause is this one.
    if (fails) throw new Error('Failed to fetch dynamically imported module')
    return {
      default: function FakeSkillsCanvas({ items, columns }) {
        return (
          <div data-testid="skills-canvas" data-columns={String(columns)}>
            {items.map((item) => item.label).join(', ')}
          </div>
        )
      },
    }
  })
}

/* A 1440px-wide window; the canvas is allowed unless reducedMotion. */
function stubDesktop({ reducedMotion }) {
  stubMatchMedia({ reducedMotion, width: 1440 })
}

const pillLabels = (container) =>
  [...container.querySelectorAll('.skill-pill')].map((pill) => pill.textContent.trim())

/* The <li> texts of the list that follows an <h3>. */
const listAfter = (heading) => {
  const list = heading.nextElementSibling
  expect(list?.tagName, `a <ul> right after "${heading.textContent}"`).toBe('UL')
  return [...list.children].map((li) => {
    expect(li.tagName).toBe('LI')
    return li.textContent.trim()
  })
}

function stubIntersectionObserver() {
  const observers = []
  class FakeObserver {
    constructor(callback, options = {}) {
      this.callback = callback
      this.options = options
      this.targets = new Set()
      observers.push(this)
    }
    observe(el) { this.targets.add(el) }
    unobserve(el) { this.targets.delete(el) }
    disconnect() { this.targets.clear() }
    takeRecords() { return [] }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)

  return {
    observers,
    report(isIntersecting) {
      observers.forEach((o) => {
        if (!o.targets.size) return
        const entries = [...o.targets].map((target) => ({
          target,
          isIntersecting,
          intersectionRatio: isIntersecting ? 0.1 : 0,
          boundingClientRect: target.getBoundingClientRect(),
          time: 0,
        }))
        o.callback(entries, o)
      })
    },
  }
}

async function renderFreshSection({ chunkFails = false, stack } = {}) {
  vi.resetModules()
  mockCanvasChunk({ fails: chunkFails })
  if (stack) {
    vi.doMock(SKILLS_DATA, async (importOriginal) => ({ ...(await importOriginal()), stack }))
  }
  const { default: SkillsSection } = await import('../../src/components/SkillsSection.jsx')
  const utils = render(<SkillsSection />)
  await act(async () => {}) // let mount effects (matchMedia, observer) run
  return utils
}

/* Every px value in a rootMargin string, e.g. "0px 0px 600px 0px" -> 600. */
const largestMargin = (rootMargin = '') =>
  Math.max(0, ...[...String(rootMargin).matchAll(/(-?\d+)px/g)].map((m) => Number(m[1])))

afterEach(() => {
  chunkRequested.mockClear()
  vi.unstubAllGlobals()
  vi.doUnmock(SKILLS_DATA) // only the columns test swaps the data in
})

describe('SkillsSection — loading the 3D canvas', () => {
  it('R4: shows pills and requests no chunk until the section is near the viewport, then loads it', async () => {
    stubDesktop({ reducedMotion: false })
    const io = stubIntersectionObserver()
    const { container } = await renderFreshSection()

    // Watching the section itself, with a generous margin.
    const section = container.querySelector('section#skills')
    const watching = io.observers.filter((o) =>
      [...o.targets].some((t) => t === section || section.contains(t))
    )
    expect(watching.length).toBeGreaterThan(0)
    expect(largestMargin(watching[0].options.rootMargin)).toBeGreaterThanOrEqual(400)

    // Far away: the browser's first report says "not intersecting".
    await act(async () => io.report(false))
    expect(chunkRequested).not.toHaveBeenCalled()
    expect(screen.queryByTestId('skills-canvas')).toBeNull()
    expect(screen.getByText('Java')).toBeTruthy()

    // Scrolled near: the chunk is requested and the canvas replaces the pills.
    await act(async () => io.report(true))
    await waitFor(() => expect(chunkRequested).toHaveBeenCalledTimes(1))
    expect(await screen.findByTestId('skills-canvas')).toBeTruthy()
  })

  /* Catches a "currently in view" hook in place of a one-way latch: scrolling
     past the section would tear down the WebGL canvas and flash the pills. */
  it('R4: once loaded, the canvas stays and the section is no longer watched when it scrolls away', async () => {
    stubDesktop({ reducedMotion: false })
    const io = stubIntersectionObserver()
    await renderFreshSection()

    await act(async () => io.report(true))
    expect(await screen.findByTestId('skills-canvas')).toBeTruthy()

    // Scrolled away again. A disconnected observer has no targets, so a
    // correct latch gets no callback here; one still watching gets "false".
    await act(async () => io.report(false))

    expect(screen.getByTestId('skills-canvas')).toBeTruthy()
    expect(io.observers.every((o) => o.targets.size === 0)).toBe(true)
    expect(chunkRequested).toHaveBeenCalledTimes(1)
  })

  /* Without an error boundary a rejected lazy import unmounts the whole app:
     a visitor who scrolls to Skills after a redeploy replaced the hashed
     chunk would get a blank page. */
  it('R7: falls back to pills and keeps the section when the canvas chunk fails to load', async () => {
    // React logs the caught error, and in development it also re-throws it as
    // a window "error" event that jsdom prints. Silence both for this test.
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const swallow = (event) => event.preventDefault()
    window.addEventListener('error', swallow)
    try {
      stubDesktop({ reducedMotion: false })
      const io = stubIntersectionObserver()
      await renderFreshSection({ chunkFails: true })

      await act(async () => io.report(true))
      await waitFor(() => expect(chunkRequested).toHaveBeenCalledTimes(1))
      // Let the rejection reach React and the re-render settle.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })

      expect(screen.getByRole('heading', { level: 2, name: /SKILLS/ })).toBeTruthy()
      expect(screen.getByRole('heading', { name: 'Certifications' })).toBeTruthy()
      expect(screen.getByText('Java')).toBeTruthy()
      expect(screen.queryByTestId('skills-canvas')).toBeNull()
    } finally {
      window.removeEventListener('error', swallow)
      quiet.mockRestore()
    }
  })

  it('R5: never requests the chunk under reduced motion, even when the section is in view', async () => {
    stubDesktop({ reducedMotion: true })
    const io = stubIntersectionObserver()
    await renderFreshSection()

    await act(async () => io.report(true))
    await act(async () => {})

    expect(chunkRequested).not.toHaveBeenCalled()
    expect(screen.queryByTestId('skills-canvas')).toBeNull()
    expect(screen.getByText('Java')).toBeTruthy()
  })

  it('R5: requests the chunk straight away where IntersectionObserver does not exist', async () => {
    stubDesktop({ reducedMotion: false })
    vi.stubGlobal('IntersectionObserver', undefined)
    await renderFreshSection()

    await waitFor(() => expect(chunkRequested).toHaveBeenCalledTimes(1))
    expect(await screen.findByTestId('skills-canvas')).toBeTruthy()
  })

  /* Catches an untextured skill handed to the canvas (a blank orb) or
     dropped from the page altogether once the canvas is up. */
  it('hands the canvas all nine skills, in order, and leaves no pills beside it', async () => {
    stubDesktop({ reducedMotion: false })
    const io = stubIntersectionObserver()
    const { container } = await renderFreshSection()

    await act(async () => io.report(true))
    const canvas = await screen.findByTestId('skills-canvas')

    expect(canvas.textContent).toBe(
      'Java, Python, C, JavaScript / TypeScript, React, Spring Boot, three.js, Git, Claude Code'
    )
    expect(pillLabels(container)).toEqual([])
  })

  /* Three logo skills, so the wide answer (ceil(3 / 2) = 2) differs from the
     fallback (4). Catches a hard-coded 4, ceil(n / 2) at every width, or the
     breakpoint moved off 900px (measured at 900 and 899). */
  it('lays the orbs out in ceil(n / 2) columns from 900px wide and in 4 columns below that', async () => {
    const stack = ['Alpha', 'Beta', 'Gamma'].map((label) => ({
      label,
      icon: 'cube',
      texture: `/tech/${label.toLowerCase()}.png`,
    }))
    const columnsAt = async (width) => {
      stubMatchMedia({ reducedMotion: false, width })
      const io = stubIntersectionObserver()
      const { unmount } = await renderFreshSection({ stack })
      await act(async () => io.report(true))
      const columns = (await screen.findByTestId('skills-canvas')).getAttribute('data-columns')
      unmount()
      return columns
    }

    expect(await columnsAt(900)).toBe('2')
    expect(await columnsAt(899)).toBe('4')
  })

  /* Catches the 700px breakpoint drifting (phones in landscape paying for
     WebGL, or small laptops losing the orbs), and the "Drag an orb" hint
     shown over pills that cannot be dragged. IntersectionObserver is absent,
     so an allowed canvas loads at once. */
  it.each([
    [699, false],
    [700, true],
  ])('at %ipx wide, offers the 3D orbs and their drag hint: %s', async (width, offered) => {
    stubMatchMedia({ reducedMotion: false, width })
    vi.stubGlobal('IntersectionObserver', undefined)
    await renderFreshSection()
    await act(async () => {}) // let a requested chunk resolve

    expect({
      canvas: screen.queryByTestId('skills-canvas') !== null,
      hint: screen.queryByText('Drag an orb to spin it.') !== null,
    }).toEqual({ canvas: offered, hint: offered })
  })
})

/* Narrow window (375px): no canvas, everything is a pill. */
describe('SkillsSection — content', () => {
  const renderNarrow = () => {
    stubMatchMedia({ reducedMotion: false, width: 375 })
    return renderFreshSection()
  }

  /* Catches the old "Tech Stack" / "Skills & Tools" headings coming back, a
     removed skill (Microsoft Office, Google Workspace, Eclipse ...) coming
     back as a pill, a skill going missing, or a pill losing its icon (for
     example SkillIcon handed the wrong prop, so it renders nothing). R3: the
     icon sits beside the visible label, so it must be aria-hidden and add
     no text of its own. The pills draw inline SVGs; a leftover Font Awesome
     <i> would show as an empty box now that the font is gone. */
  it('shows the INVENTORY label, a SKILLS heading and the nine stack skills as pills, in order, each with one aria-hidden SVG icon', async () => {
    const { container } = await renderNarrow()

    expect(screen.getByText('INVENTORY')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: /SKILLS/ })).toBeTruthy()
    expect(screen.queryByText('Tech Stack')).toBeNull()
    expect(screen.queryByText(/Skills & Tools/)).toBeNull()
    expect(pillLabels(container)).toEqual([
      'Java',
      'Python',
      'C',
      'JavaScript / TypeScript',
      'React',
      'Spring Boot',
      'three.js',
      'Git',
      'Claude Code',
    ])
    const withIcon = [...container.querySelectorAll('.skill-pill')].filter(
      (pill) =>
        pill.querySelectorAll('svg').length === 1 &&
        pill.querySelectorAll('svg[aria-hidden="true"]').length === 1 &&
        pill.querySelector('i') === null
    )
    expect(withIcon).toHaveLength(9)
  })

  /* Catches the pills drawing the right number of icons but the wrong ones:
     every pill given the same glyph, or the list shifted by one. Compared
     with what the real SkillIcon draws for each name, typed out here. */
  it('draws each pill with its own skill\'s glyph', async () => {
    const { container } = await renderNarrow()
    const drawing = (svg) => [...svg.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ')
    const expected = ['java', 'python', 'c', 'js', 'react', 'leaf', 'cube', 'git', 'terminal'].map((name) => {
      const { container: alone, unmount } = render(<SkillIcon name={name} />)
      const d = drawing(alone.querySelector('svg'))
      unmount()
      return d
    })

    const drawn = [...container.querySelectorAll('.skill-pill')].map((pill) => {
      const svg = pill.querySelector('svg')
      return svg ? drawing(svg) : null
    })

    expect(drawn).toEqual(expected)
  })

  it('lists the "Also used" tools and the four certifications under their own headings, as plain lists, not cards', async () => {
    const { container } = await renderNarrow()

    const alsoUsed = screen.getByRole('heading', { level: 3, name: 'Also used' })
    const certifications = screen.getByRole('heading', { level: 3, name: 'Certifications' })

    expect(listAfter(alsoUsed)).toEqual([
      'HTML', 'CSS', 'FastAPI', 'PostgreSQL', 'JUnit', 'Docker', 'Jenkins',
      'Postman', 'n8n', 'GitHub', 'VS Code', 'Eclipse', 'LaTeX',
    ])
    expect(listAfter(certifications)).toEqual([
      'ChatGPT Prompt Engineering for Developers',
      'IBM Generative AI Essentials',
      'IBM RAG for Enhanced AI Output',
      'Wells Fargo Software Engineering Job Simulation Certificate',
    ])
    expect(container.querySelector('.cert-card')).toBeNull()
    expect(container.querySelector('.fa-certificate')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = await renderNarrow()

    expect(await axeViolations(container)).toEqual([])
  })
})
