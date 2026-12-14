/* Runs against the real src/data/skills.js. The nine stack labels, the
   "Also used" list and the certifications are pinned where they show up on
   the page (tests/components/SkillsSection.test.jsx) and in
   tests/data/facts.test.js; this file pins the logos, which only the 3D
   canvas uses and no unit test can see. */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stack } from '../../src/data/skills.js'

// Vitest runs from the repo root (where package.json is).
const inPublic = (webPath) => resolve(process.cwd(), 'public', webPath.replace(/^\//, ''))

describe('skills data — logos', () => {
  /* Catches a logo given to Spring Boot or three.js before the owner supplied
     one (even `texture: undefined` counts), or a logo paired with the wrong
     skill. */
  it('gives a texture to exactly the seven skills with a supplied logo, in order', () => {
    const textured = stack.filter((skill) => 'texture' in skill).map((skill) => [skill.label, skill.texture])

    expect(textured).toEqual([
      ['Java', '/tech/java.png'],
      ['Python', '/tech/python.png'],
      ['C', '/tech/c.png'],
      ['JavaScript / TypeScript', '/tech/js.png'],
      ['React', '/tech/react.png'],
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
