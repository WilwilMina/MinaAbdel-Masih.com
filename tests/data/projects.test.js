// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* data/projects.js: the ten projects (four featured "level select" cards and
   six side quests), what each one links to, and the facts the owner has
   corrected. Runs against the real file, so a stray field, a dead link or a
   retired project name cannot slip back in.

   repoStatus answers "where does this project's source live?" for the
   assistant's prompt; projectLinks turns the same answer into the modal's
   link list. */
import { describe, expect, it } from 'vitest'
import * as data from '../../src/data/projects.js'
import { allProjects, featured, projectLinks, repoStatus, sideQuests } from '../../src/data/projects.js'

const byId = (id) => allProjects.find((p) => p.id === id)
const isText = (v) => typeof v === 'string' && v.trim().length > 0

describe('project list', () => {
  // Catches a reordered, dropped or duplicated project, or allProjects
  // drifting from the two lists it is built from.
  it('has the four featured and six side quests, in order, with allProjects joining them', () => {
    expect(featured.map((p) => p.id)).toEqual(['clarity', 'civic', 'pullup', 'apt'])
    expect(sideQuests.map((p) => p.id)).toEqual([
      'rooted',
      'stress-test',
      'stock-intraday',
      'ugrep',
      'world-cup',
      'access-control',
    ])
    expect(allProjects).toEqual([...featured, ...sideQuests])
  })

  // Catches a card that would render a blank label, an empty modal section,
  // or a card tag missing from the modal's Stack list. The dev note and build
  // list are optional and pinned per project in the next test.
  it('gives every featured project its card and modal fields, with 3 or 4 card tags taken from its stack', () => {
    for (const p of featured) {
      for (const field of ['id', 'title', 'category', 'kicker', 'desc', 'hardPart']) {
        expect(isText(p[field]), `${p.id}.${field}`).toBe(true)
      }
      expect(p.tags.length > 0 && p.tags.every(isText), `${p.id}.tags`).toBe(true)
      expect(p.cardTags.length, `${p.id}.cardTags length`).toBeGreaterThanOrEqual(3)
      expect(p.cardTags.length, `${p.id}.cardTags length`).toBeLessThanOrEqual(4)
      expect(p.cardTags.filter((t) => !p.tags.includes(t)), `${p.id} card tags not in tags`).toEqual([])
      expect(p.screenshot === null || /^\/images\/projects\/[\w-]+\.(webp|png|jpe?g)$/.test(p.screenshot), `${p.id}.screenshot`).toBe(true)
    }
  })

  // The owner wrote a build list and a dev note for three of the four. Pullup
  // has neither: no build list was written, and its dev note was removed on
  // purpose, so neither may be made up or put back.
  it('has a build list and a dev note for clarity, civic and apt and neither for pullup', () => {
    expect(featured.filter((p) => 'built' in p).map((p) => p.id)).toEqual(['clarity', 'civic', 'apt'])
    expect(featured.filter((p) => 'devNote' in p).map((p) => p.id)).toEqual(['clarity', 'civic', 'apt'])
    for (const p of featured.filter((p) => 'devNote' in p)) {
      expect(isText(p.devNote), `${p.id}.devNote`).toBe(true)
    }
  })

  // Catches invented copy: the owner wrote no hard part, dev note or build
  // list for any side quest.
  it('gives every side quest a one-line summary and no hard part, dev note or build list', () => {
    for (const p of sideQuests) {
      for (const field of ['id', 'title', 'summary', 'desc']) {
        expect(isText(p[field]), `${p.id}.${field}`).toBe(true)
      }
      expect(p.tags.length > 0 && p.tags.every(isText), `${p.id}.tags`).toBe(true)
      expect(['hardPart', 'devNote', 'built'].filter((f) => f in p), `${p.id} invented fields`).toEqual([])
    }
  })

  // Catches a placeholder or http link going live, and a private course
  // repo being published by mistake.
  it('links every project to an https GitHub repo, except the two private course projects', () => {
    expect(allProjects.filter((p) => p.locked === true).map((p) => p.id)).toEqual(['ugrep', 'access-control'])

    for (const p of allProjects.filter((p) => !p.locked)) {
      expect(p.github, `${p.id}.github`).toMatch(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/)
      if ('demo' in p) expect(p.demo, `${p.id}.demo`).toMatch(/^https:\/\/\S+$/)
      if ('video' in p) expect(p.video, `${p.id}.video`).toMatch(/^https:\/\/\S+$/)
      if ('repoLabel' in p) expect(isText(p.repoLabel), `${p.id}.repoLabel`).toBe(true)
    }
  })
})

describe('pinned facts', () => {
  it('apt: the build list counts 20 endpoints, not 21', () => {
    const built = JSON.stringify(byId('apt').built)

    expect(built).toContain('20 endpoints')
    expect(built).not.toContain('21 endpoints')
  })

  it('clarity: links to its Team repo, then its demo video', () => {
    const clarity = byId('clarity')

    expect(projectLinks(clarity)).toEqual([
      { label: 'Team repo', url: clarity.github },
      { label: 'Demo video', url: clarity.video },
    ])
  })

  // civic's live demo is pinned in ProjectModal.test.jsx, which opens civic
  // and requires a "Live demo" link to civic.demo.

  // "Blender" also covers civic's tags; "placement" and "3rd" are the
  // retired hackathon claims.
  it('retired projects, claims and the old exports are gone', () => {
    const text = JSON.stringify(allProjects)

    expect(['placement', '3rd', 'Student Productivity Tool', 'Blender'].filter((p) => text.includes(p))).toEqual([])
    expect(allProjects.filter((p) => ['portfolio', 'student-tool'].includes(p.id))).toEqual([])
    expect([data.tier1, data.tier2]).toEqual([undefined, undefined])
  })
})

describe('projectLinks', () => {
  const GH = 'https://github.com/someone/thing'
  const DEMO = 'https://thing.example'
  const VIDEO = 'https://video.example/watch'

  it.each([
    { name: 'a plain public repo gets one GitHub link', project: { github: GH }, want: [{ label: 'GitHub', url: GH }] },
    {
      name: 'a repo label replaces "GitHub" and a demo follows the repo',
      project: { github: GH, repoLabel: 'Team repo', demo: DEMO },
      want: [
        { label: 'Team repo', url: GH },
        { label: 'Live demo', url: DEMO },
      ],
    },
    {
      name: 'a demo video comes last, after the repo and live demo',
      project: { github: GH, demo: DEMO, video: VIDEO },
      want: [
        { label: 'GitHub', url: GH },
        { label: 'Live demo', url: DEMO },
        { label: 'Demo video', url: VIDEO },
      ],
    },
    { name: 'a locked project gets no links, even with a repo and demo', project: { locked: true, github: GH, demo: DEMO }, want: [] },
    { name: "the '#' placeholder gets no repo link but keeps its demo", project: { github: '#', demo: DEMO }, want: [{ label: 'Live demo', url: DEMO }] },
  ])('$name', ({ project, want }) => {
    expect(projectLinks(project)).toEqual(want)
  })
})

describe('repoStatus', () => {
  it.each([
    {
      name: 'a real GitHub URL is public and carries that URL',
      project: { github: 'https://github.com/someone/thing' },
      want: { kind: 'public', url: 'https://github.com/someone/thing' },
    },
    {
      name: 'a locked course project is private',
      project: { locked: true },
      want: { kind: 'private' },
    },
    {
      name: 'a locked project stays private even if it also has a GitHub URL',
      project: { locked: true, github: 'https://github.com/someone/secret' },
      want: { kind: 'private' },
    },
    {
      name: "the '#' placeholder is unpublished, not a link",
      project: { github: '#' },
      want: { kind: 'unpublished' },
    },
    {
      name: 'a project with no github field is unpublished',
      project: {},
      want: { kind: 'unpublished' },
    },
  ])('$name', ({ project, want }) => {
    expect(repoStatus(project)).toEqual(want)
  })
})
