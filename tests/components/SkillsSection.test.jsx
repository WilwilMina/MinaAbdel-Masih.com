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
   - matchMedia is the shared helper (tests/helpers/matchMedia.js) for the
     reduced-motion queries, wrapped so any "min-width" query matches: a
     desktop-wide window. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { stubMatchMedia } from '../helpers/matchMedia.js'

const chunkRequested = vi.fn()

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
      default: function FakeSkillsCanvas({ items }) {
        return <div data-testid="skills-canvas">{items.length} balls</div>
      },
    }
  })
}

function stubDesktop({ reducedMotion }) {
  stubMatchMedia({ reducedMotion })
  const base = window.matchMedia
  const wide = (query) => ({
    media: query,
    matches: true,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => true,
  })
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query) => (/min-width/i.test(query) ? wide(query) : base(query)))
  )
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

async function renderFreshSection({ chunkFails = false } = {}) {
  vi.resetModules()
  mockCanvasChunk({ fails: chunkFails })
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

      expect(screen.getByRole('heading', { name: 'Skills & Tools' })).toBeTruthy()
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
})
