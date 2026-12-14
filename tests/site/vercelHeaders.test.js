// @vitest-environment node
// (Reads files from disk; no page is rendered.)
/* vercel.json: the security headers Vercel adds to every response. The
   Content-Security-Policy is enforced (not report-only), and these tests
   check it against what the site really loads: the Google Fonts stylesheet
   and font files named in index.html, the contact form's Apps Script and the
   guestbook's Apps Script address. A policy that blocks one of those breaks
   the live site silently, so each is checked against the directive that
   governs it. A second block caches the hashed build files in /assets/,
   and vite.config.js copies the every-page headers to the preview server.

   Plain string parsing on purpose: no CSP parser dependency. */
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { guestbookUrl } from '../../src/lib/guestbook.js'

// vite.config.js calls loadEnv, which would read .env.local (it holds the
// real Gemini key). Tests never load it: this stand-in returns nothing.
vi.mock('vite', async (importOriginal) => ({ ...(await importOriginal()), loadEnv: () => ({}) }))

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8')

const config = JSON.parse(read('../../vercel.json'))
const headers = config.headers?.find((block) => block.source === '/(.*)')?.headers ?? []
const named = (key) => headers.filter((h) => h.key.toLowerCase() === key.toLowerCase())
const value = (key) => named(key)[0]?.value

/* "a b; c d e" -> Map { a => [b], c => [d, e] }, plus any directive named twice
   (a browser silently ignores the second one). */
function parsePolicy(policy = '') {
  const directives = new Map()
  const repeated = []
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/).filter(Boolean)
    if (!name) continue
    const key = name.toLowerCase()
    if (directives.has(key)) repeated.push(key)
    else directives.set(key, sources)
  }
  return { directives, repeated }
}

const { directives, repeated } = parsePolicy(value('Content-Security-Policy'))
const sources = (name) => directives.get(name) ?? []

/* Whether a CSP source list lets the page reach an absolute https address.
   Covers what this site could reasonably write: scheme-only ("https:"),
   host ("fonts.gstatic.com"), scheme + host, "*." subdomain wildcards and
   path prefixes. Keywords like 'self' never match a foreign host. */
function allows(list, address) {
  const url = new URL(address)
  return list.some((source) => {
    if (source === '*') return true
    if (source.startsWith("'")) return false
    if (/^[a-z][a-z0-9+.-]*:$/i.test(source)) return url.protocol === source.toLowerCase()
    const match = source.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/i)
    if (!match) return false
    const [, scheme, wildcard, host, port, path] = match
    if ((scheme ? `${scheme.toLowerCase()}:` : 'https:') !== url.protocol) return false
    const hostname = url.hostname.toLowerCase()
    const wanted = host.toLowerCase()
    if (wildcard ? !hostname.endsWith(`.${wanted}`) : hostname !== wanted) return false
    if (port !== '*' && (port ?? '') !== url.port) return false
    if (!path) return true
    return path.endsWith('/') ? url.pathname.startsWith(path) : url.pathname === path
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('vercel.json — Content-Security-Policy', () => {
  // Catches the policy staying report-only (it then blocks nothing), or two
  // enforced policies (a browser applies both, so the stricter one wins and
  // can block what the other allows).
  it('sends exactly one enforced policy and no report-only one', () => {
    expect(named('Content-Security-Policy')).toHaveLength(1)
    expect(named('Content-Security-Policy-Report-Only')).toHaveLength(0)
  })

  it('names no directive twice', () => {
    expect(repeated).toEqual([])
  })

  // Catches a script source being widened: with only 'self', injected
  // markup cannot run inline script or load it from anywhere else.
  it("allows scripts from 'self' only", () => {
    expect(sources('script-src')).toEqual(["'self'"])
  })

  it("falls back to 'self' for anything without its own directive", () => {
    expect(sources('default-src')).toEqual(["'self'"])
  })

  // Catches the lock-down directives, which default-src does not cover.
  // (Without frame-ancestors the page could be framed by any site in
  // browsers that ignore X-Frame-Options when a CSP is present.)
  it("locks base-uri and form-action to 'self', and object-src and frame-ancestors to 'none'", () => {
    expect(sources('base-uri')).toEqual(["'self'"])
    expect(sources('form-action')).toEqual(["'self'"])
    expect(sources('object-src')).toEqual(["'none'"])
    expect(sources('frame-ancestors')).toEqual(["'none'"])
  })

  it('allows the site and Google Fonts for styles and fonts, and the site for images', () => {
    expect(sources('style-src')).toEqual(expect.arrayContaining(["'self'", 'https://fonts.googleapis.com']))
    expect(sources('font-src')).toEqual(expect.arrayContaining(['https://fonts.gstatic.com']))
    expect(sources('img-src')).toEqual(expect.arrayContaining(["'self'"]))
  })

  // Catches the contact form and guestbook being blocked: Apps Script
  // answers from script.google.com and redirects to
  // script.googleusercontent.com.
  it("allows the site and both Apps Script hosts for fetch", () => {
    expect(sources('connect-src')).toEqual(
      expect.arrayContaining([
        "'self'",
        'https://script.google.com',
        'https://script.googleusercontent.com',
      ])
    )
  })

  // Catches any widening the checks above let through because they only ask
  // for sources to be PRESENT: a scheme-only "https:" or "*.google.com" in
  // connect-src or img-src, 'unsafe-eval' in style-src, or a new directive
  // such as script-src-elem 'unsafe-inline', which overrides script-src for
  // <script> tags. A deliberate change to the policy is made here too.
  it('lists exactly these directives with exactly these sources', () => {
    const expected = {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'", 'https://script.google.com', 'https://script.googleusercontent.com'],
      'worker-src': ["'self'", 'blob:'],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
    }
    const sorted = (entries) =>
      Object.fromEntries(entries.map(([name, list]) => [name, [...list].sort()]).sort())

    expect(sorted([...directives])).toEqual(sorted(Object.entries(expected)))
  })

  // Catches a wildcard that would make any directive meaningless.
  it('has no bare * source in any directive', () => {
    const wild = [...directives].filter(([, list]) => list.includes('*')).map(([name]) => name)

    expect(directives.size).toBeGreaterThan(0)
    expect(wild).toEqual([])
  })
})

describe('vercel.json — the policy allows what the site loads', () => {
  const html = read('../../index.html')
  const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => ({
    rel: tag.match(/\brel="([^"]*)"/)?.[1] ?? '',
    href: tag.match(/\bhref="([^"]*)"/)?.[1] ?? '',
  }))
  const external = links.filter((link) => /^https?:\/\//.test(link.href))
  const stylesheets = external.filter((link) => link.rel.split(/\s+/).includes('stylesheet'))
  const preconnects = external.filter((link) => link.rel.split(/\s+/).includes('preconnect'))

  // Catches the font stylesheet being blocked: every heading would fall
  // back to the stand-in font.
  it('allows every external stylesheet in index.html under style-src', () => {
    expect(stylesheets.length).toBeGreaterThan(0)

    const blocked = stylesheets.filter((link) => !allows(sources('style-src'), link.href))

    expect(blocked.map((link) => link.href)).toEqual([])
  })

  // A preconnect to a host the policy blocks is a wasted connection and a
  // sign the policy and the page have drifted apart.
  it('allows every host index.html preconnects to under style-src, font-src or connect-src', () => {
    expect(preconnects.length).toBeGreaterThanOrEqual(2)
    const governing = [...sources('style-src'), ...sources('font-src'), ...sources('connect-src')]

    const blocked = preconnects.filter((link) => !allows(governing, link.href))

    expect(blocked.map((link) => link.href)).toEqual([])
  })

  // Catches the contact form silently failing to send: its address is read
  // from src/lib/contact.js, so a move to another host shows up here.
  it("allows the contact form's Apps Script address under connect-src", () => {
    const scriptUrl = read('../../src/lib/contact.js').match(/SCRIPT_URL\s*=\s*['"]([^'"]+)['"]/)?.[1]

    expect(scriptUrl).toMatch(/^https:\/\//)
    expect(allows(sources('connect-src'), scriptUrl)).toBe(true)
  })

  // Catches the guestbook being blocked. guestbookUrl() accepts only
  // script.google.com addresses, so any it returns must be allowed.
  it('allows a guestbook Apps Script address under connect-src', () => {
    vi.stubEnv('VITE_GUESTBOOK_URL', 'https://script.google.com/macros/s/AKfycbExampleOnly/exec')

    const url = guestbookUrl()

    expect(url).toBe('https://script.google.com/macros/s/AKfycbExampleOnly/exec')
    expect(allows(sources('connect-src'), url)).toBe(true)
  })
})

describe('vercel.json — the other security headers', () => {
  // Catches a header being dropped while the policy is edited.
  it('keeps nosniff, the referrer policy and X-Frame-Options DENY', () => {
    expect(value('X-Content-Type-Options')).toBe('nosniff')
    expect(value('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(value('X-Frame-Options')).toBe('DENY')
  })

  it('disables camera, microphone and geolocation in Permissions-Policy', () => {
    const features = Object.fromEntries(
      (value('Permissions-Policy') ?? '')
        .split(',')
        .map((entry) => entry.trim().split('='))
        .filter(([name]) => name)
    )

    expect(features).toEqual(
      expect.objectContaining({ camera: '()', microphone: '()', geolocation: '()' })
    )
  })

  // Catches a page on another site that opens this one in a popup keeping a
  // handle to its window (the start of most cross-site leak attacks).
  it('isolates the browsing context with Cross-Origin-Opener-Policy: same-origin', () => {
    expect(value('Cross-Origin-Opener-Policy')).toBe('same-origin')
  })
})

describe('vercel.json — caching', () => {
  // Catches the long cache being dropped (every visit re-downloads the
  // bundle) or widened: Vite names each built file after its content, so
  // only /assets/ may be cached for a year.
  it('caches /assets/ for a year as immutable, and sends nothing else there', () => {
    const assets = config.headers.filter((block) => block.source === '/assets/(.*)')

    expect(assets).toHaveLength(1)
    expect(assets[0].headers).toEqual([{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }])
  })

  // Catches the year-long cache landing on every page: index.html would be
  // pinned in browsers, and no update would ever reach a returning visitor.
  it('sends no Cache-Control from the every-page block', () => {
    expect(named('Cache-Control')).toEqual([])
  })

  // Catches a third block (or a renamed one) sneaking in beside the two.
  it('has exactly the every-page block and the /assets/ block', () => {
    expect(config.headers.map((block) => block.source)).toEqual(['/(.*)', '/assets/(.*)'])
  })
})

/* vite.config.js gives `npm run preview` (and so the Playwright tests) the
   same headers. Its loadEnv is replaced so the real .env.local is never read
   here. */
describe('vite.config.js — preview headers', () => {
  // Catches the preview server drifting from vercel.json: a change the CSP
  // would block on the live site would pass the end-to-end tests.
  it("sends every header of vercel.json's every-page block, and only those", async () => {
    const { default: viteConfig } = await import('../../vite.config.js')

    const resolved = viteConfig({ mode: 'production', command: 'serve' })

    expect(resolved.preview.headers).toEqual(Object.fromEntries(headers.map(({ key, value }) => [key, value])))
  })
})
