// @vitest-environment node
// (Reads files from disk; no page is rendered.)
/* public/404.html: the page Vercel serves for an address that does not
   exist. It is plain HTML outside the app, so it cannot read src/tokens.css
   or data/bio.js; these tests hold it to them instead. */
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bio } from '../../src/data/bio.js'

const path = (rel) => new URL(rel, import.meta.url)
const PAGE = path('../../public/404.html')
const html = existsSync(PAGE) ? readFileSync(PAGE, 'utf8') : ''
const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/gi)].map((m) => m[1])

describe('public/404.html', () => {
  // Catches the file being lost: Vercel would show its own bare 404.
  it('exists', () => {
    expect(existsSync(PAGE)).toBe(true)
  })

  // Catches a script being added: the CSP allows only same-origin scripts,
  // and the page promises to work with none.
  it('has no script', () => {
    expect(html).not.toMatch(/<script\b/i)
  })

  // Catches the error page being indexed by search engines as a real page.
  it('asks search engines not to index it', () => {
    expect(html).toMatch(/<meta\s+name="robots"\s+content="[^"]*\bnoindex\b[^"]*"/i)
  })

  // Catches the way back being dropped: the visitor would be stranded.
  it('links back to the home page', () => {
    expect(hrefs).toContain('/')
  })

  // Catches the resume link pointing at a file that is not there (it is
  // typed by hand here), or drifting from the one the site links.
  it("links the profile's resume, and that file exists in public/", () => {
    expect(hrefs).toContain(bio.resume)
    expect(existsSync(path(`../../public${bio.resume}`))).toBe(true)
  })

  // Catches a colour that is not in the palette: the page's colours are
  // copied from src/tokens.css by hand and drift when a token changes.
  it('uses only colours from the palette in src/tokens.css', () => {
    const tokens = readFileSync(path('../../src/tokens.css'), 'utf8')
    const palette = new Set([...tokens.matchAll(/--[\w-]+:\s*(#[0-9a-f]{3,8})\b/gi)].map((m) => m[1].toLowerCase()))
    const used = [...html.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase())

    expect(palette.size).toBeGreaterThan(0)
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((hex) => !palette.has(hex))).toEqual([])
  })
})
