// @vitest-environment node
// (Reads files from disk; no page is rendered.)
/* index.html: the head tags search engines and link previews read, and the
   <noscript> fallback. Several facts there are copied by hand from
   src/data/bio.js (name, profile links, resume path) because index.html is
   static and cannot import it. These tests pin the copies to bio.js so the
   two cannot drift apart, pin the preview picture to the file that ships
   in public/, and check every file the page names exists there.

   Plain string and regex parsing on purpose: no HTML parser dependency. */
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bio } from '../../src/data/bio.js'

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

/* Every <meta> tag's attributes, e.g. { property: 'og:title', content: '...' }. */
const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) =>
  Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]))
)
/* The content of the meta tag whose name or property is `key`. */
const meta = (key) => metas.find((m) => m.name === key || m.property === key)?.content

const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? ''
const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1]

const SITE = 'https://minaabdel-masih.com/'
const OG_IMAGE = 'https://minaabdel-masih.com/og.png'

describe('index.html structured data (JSON-LD)', () => {
  // Catches a trailing comma or stray quote: Google drops the whole block
  // silently when it is not valid JSON.
  it('parses as JSON and describes a Person', () => {
    expect(jsonLd).toBeDefined()

    const data = JSON.parse(jsonLd)

    expect(data['@type']).toBe('Person')
  })

  // Catches the name or a profile link being changed in bio.js and not here.
  it('names the person and lists exactly the LinkedIn and GitHub profiles from bio.js', () => {
    const data = JSON.parse(jsonLd)

    expect(data.name).toBe(bio.name)
    expect(data.sameAs).toEqual([bio.linkedin, bio.github])
  })

  // Catches the site's address being spelled three different ways (www,
  // http, no trailing slash), which splits it into separate pages for Google.
  it('uses the same site address as the canonical link and og:url', () => {
    expect(canonical).toBe(SITE)
    expect(meta('og:url')).toBe(SITE)
    expect(JSON.parse(jsonLd).url).toBe(SITE)
  })
})

describe('index.html <noscript> fallback', () => {
  // Catches the fallback pointing at an old resume file or profile, which a
  // visitor without JavaScript has no other way to correct.
  it('links to the resume, LinkedIn and GitHub from bio.js', () => {
    const hrefs = [...noscript.matchAll(/href="([^"]*)"/g)].map(([, href]) => href)

    expect(hrefs).toEqual(expect.arrayContaining([bio.resume, bio.linkedin, bio.github]))
  })
})

describe('index.html link preview', () => {
  // Catches a relative address (previews need an absolute one) or the two
  // tags pointing at different pictures.
  it('og:image and twitter:image both point at the absolute og.png address', () => {
    expect(meta('og:image')).toBe(OG_IMAGE)
    expect(meta('twitter:image')).toBe(OG_IMAGE)
  })

  // Catches og.png going missing from public/ (a broken preview on every
  // share), not being a PNG, or being re-made at a size that no longer
  // matches the tags. Width and height come from the PNG's IHDR header.
  it('public/og.png exists and is a 1200 x 630 PNG, matching og:image:width and og:image:height', () => {
    const png = readFileSync(new URL('../../public/og.png', import.meta.url))

    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(png.toString('ascii', 12, 16)).toBe('IHDR')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
    expect([meta('og:image:width'), meta('og:image:height')]).toEqual(['1200', '630'])
  })

  // Catches the share title drifting from the tab title.
  it('og:title is the same text as <title>', () => {
    expect(title).toBeTruthy()
    expect(meta('og:title')).toBe(title)
  })
})

/* True when public/<rel> exists with exactly this case. existsSync is not
   enough: Windows matches /images/Portrait.webp to portrait.webp, Vercel's
   Linux filesystem does not. */
function existsExactCase(rel) {
  let dir = new URL('../../public/', import.meta.url)
  for (const part of rel.split('/')) {
    if (!readdirSync(dir).includes(part)) return false
    dir = new URL(`${part}/`, dir)
  }
  return true
}

describe('index.html asset paths', () => {
  // scripts/check-assets.mjs scans src/ only, so nothing else checks the
  // files index.html names. Catches a renamed or wrongly cased favicon,
  // portrait, resume or preview picture: invisible on Windows, a 404 live.
  it('every file it points at on this site exists in public/ with the same case', () => {
    const paths = [...html.matchAll(/"(?:https:\/\/minaabdel-masih\.com)?\/([^"\s]+)"/g)]
      .map(([, rel]) => rel)
      .filter((rel) => !rel.startsWith('src/') && !rel.endsWith('/'))
    expect(paths.length).toBeGreaterThanOrEqual(5)

    expect(paths.filter((rel) => !existsExactCase(rel))).toEqual([])
  })
})

describe('index.html meta description', () => {
  // Catches a description short enough that Google writes its own, or long
  // enough to be cut off mid-sentence in results; and the old "Aspiring"
  // wording coming back.
  it('is 70 to 160 characters long and does not say "Aspiring"', () => {
    const description = meta('description')

    expect(description?.length).toBeGreaterThanOrEqual(70)
    expect(description?.length).toBeLessThanOrEqual(160)
    expect(description).not.toMatch(/aspiring/i)
  })
})
