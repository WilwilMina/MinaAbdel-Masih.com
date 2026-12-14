// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* Runs against the real src/data/skills.js. The nine stack labels, the
   "Also used" list and the certifications are pinned where they show up on
   the page (tests/components/SkillsSection.test.jsx) and in
   tests/data/facts.test.js; this file pins the logos, which only the 3D
   canvas uses and no unit test can see, and the pill icon names, checked
   against the real SkillIcon component.

   The last block reads files from disk to pin that Font Awesome is gone
   from the build: the pills draw inline SVGs now, and the icon font cost
   every visitor about 250 kB. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stack } from '../../src/data/skills.js'
import { SKILL_ICONS } from '../../src/components/SkillIcon.jsx'

// Vitest runs from the repo root (where package.json is).
const fromRoot = (...parts) => resolve(process.cwd(), ...parts)
const inPublic = (webPath) => fromRoot('public', webPath.replace(/^\//, ''))

describe('skills data — logos', () => {
  /* Catches a skill losing its logo (it would drop from an orb to a pill),
     or a logo paired with the wrong skill. */
  it('gives every one of the nine skills its own logo, in order', () => {
    const textured = stack.filter((skill) => 'texture' in skill).map((skill) => [skill.label, skill.texture])

    expect(textured).toEqual([
      ['Java', '/tech/java.png'],
      ['Python', '/tech/python.png'],
      ['C', '/tech/c.png'],
      ['JavaScript / TypeScript', '/tech/js.png'],
      ['React', '/tech/react.png'],
      ['Spring Boot', '/tech/springboot.png'],
      ['three.js', '/tech/threejs.png'],
      ['Git', '/tech/git.png'],
      ['Claude Code', '/tech/claudecode.png'],
    ])
  })

  /* Catches a typo or wrong-case path, which would ship a blank orb. The file
     check is exact-case only on a case-sensitive filesystem; scripts/
     check-assets.mjs covers case on Windows. */
  it('points every texture at a file that exists under public/', () => {
    const missing = stack
      .filter((skill) => skill.texture)
      .map((skill) => skill.texture)
      .filter((path) => !existsSync(inPublic(path)))

    expect(missing).toEqual([])
  })
})

describe('skills data — pill icons', () => {
  /* Catches a Font Awesome class string left behind, or a glyph paired with
     the wrong skill (two pills swapping marks). */
  it('names each skill\'s pill icon, in order', () => {
    expect(stack.map((skill) => [skill.label, skill.icon])).toEqual([
      ['Java', 'java'],
      ['Python', 'python'],
      ['C', 'c'],
      ['JavaScript / TypeScript', 'js'],
      ['React', 'react'],
      ['Spring Boot', 'leaf'],
      ['three.js', 'cube'],
      ['Git', 'git'],
      ['Claude Code', 'terminal'],
    ])
  })

  /* Catches a skill added later with a typo'd or not-yet-drawn icon name:
     SkillIcon would render nothing and the pill would lose its icon. */
  it('names only icons that SkillIcon can draw', () => {
    const undrawable = stack
      .filter((skill) => !Object.hasOwn(SKILL_ICONS, skill.icon))
      .map((skill) => `${skill.label}: ${skill.icon}`)

    expect(undrawable).toEqual([])
  })
})

describe('Font Awesome is removed', () => {
  /* Catches the icon-font loader coming back: main.jsx importing it after
     first paint, or src/icons.js left in place for something to re-import. */
  it('no longer has src/icons.js, and main.jsx does not import it', () => {
    const main = readFileSync(fromRoot('src', 'main.jsx'), 'utf8')

    expect(existsSync(fromRoot('src', 'icons.js'))).toBe(false)
    expect(main).not.toMatch(/import\s*\(?\s*['"]\.\/icons(\.js)?['"]/)
  })

  /* Catches the package staying installed, where any stray import would
     quietly pull the whole font back into the build. */
  it('no longer lists @fortawesome/fontawesome-free in package.json', () => {
    const pkg = JSON.parse(readFileSync(fromRoot('package.json'), 'utf8'))
    const listed = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })

    expect(listed).not.toContain('@fortawesome/fontawesome-free')
  })
})
