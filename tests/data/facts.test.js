// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* Runs against the real data files. Pins the corrected profile facts (degree,
   minor, class rank, job titles, certifications) and the current project
   list, so a stale line, such as the old AI concentration, Math minor or a
   retired project, cannot creep back into the site, the FAQ or the
   assistant's prompt. Softer AI wording ("focused on AI", "applied AI",
   the IBM AI certifications) is intentionally allowed. */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bio, experience, notes } from '../../src/data/bio.js'
import * as about from '../../src/data/about.js'
import { setup } from '../../src/data/setup.js'
import { now } from '../../src/data/now.js'
import { answers } from '../../src/data/faq.js'
import { certifications } from '../../src/data/skills.js'
import { allProjects } from '../../src/data/projects.js'
import { buildSystemPrompt } from '../../src/lib/systemPrompt.js'

// Imported lazily so the rest of this file still runs if hero.js is missing;
// the hero scan below then fails on its own. The path sits in a variable
// because Vite resolves a literal import() path up front and would fail the
// whole file.
const HERO_PATH = '../../src/data/hero.js'
const hero = await import(/* @vite-ignore */ HERO_PATH).catch(() => null)

const job = (org) => experience.find((e) => e.org === org)

describe('bio', () => {
  it('states the degree without a concentration', () => {
    expect(bio.degree).toBe('B.S. Computer Science')
  })

  it('states the Business minor', () => {
    expect(bio.minor).toBe('Business')
  })

  it('states the class rank with the class size', () => {
    expect(bio.standing).toBe('Ranked #1 of 7,793 in his class by GPA')
  })
})

describe('experience', () => {
  it('titles the Zaki Technology role as freelance', () => {
    expect(job('Zaki Technology').role).toBe('Freelance Automation Developer')
  })

  it('describes the Walgreens enrollments as a count', () => {
    expect(job('Walgreens').work).toContain(
      'Enrolled 100-200 customers in the Walgreens credit card program; Employee of the Month multiple times.'
    )
  })
})

describe('about', () => {
  it('leads the honours with GPA and class rank', () => {
    expect(about.honors[0].text).toBe('GPA 4.0 / Class Rank #1 of 7,793')
  })

  it('lists the degree, school, graduation date and minor under academics', () => {
    expect(about.academics).toEqual(['B.S. Computer Science', 'NC State', 'expected May 2028', 'Business minor'])
  })
})

describe('setup', () => {
  // The Loadout tests swap setup.js for a fake, so only this pins the real gear.
  it('lists the laptop, keyboard and mouse in the loadout', () => {
    expect(setup.items).toEqual([
      { label: 'Laptop', value: 'ThinkPad P1 Gen 6' },
      { label: 'Keyboard', value: 'Keychron K4' },
      { label: 'Mouse', value: 'Logitech MX Master 3S' },
    ])
  })
})

describe('faq answers', () => {
  it('who: mentions the Business minor and the class rank', () => {
    expect(answers.who).toContain('Business minor')
    expect(answers.who).toContain('ranked #1 of 7,793 in his class')
  })

  it('projects: keeps Rooted at IBM × NCCU without the AI/ML lead claim', () => {
    expect(answers.projects).toContain('Rooted')
    expect(answers.projects).toContain('IBM × NCCU')
    expect(answers.projects).not.toContain('AI/ML lead')
  })

  // Hand-written, so it does not follow projects.js on its own.
  it('projects: names the four featured projects', () => {
    const text = answers.projects.toLowerCase()

    const missing = ['Clarity', 'Honda Civic 3D Explorer', 'Pull-up Form Checker', 'Academic Progress Tracker'].filter(
      (name) => !text.includes(name.toLowerCase())
    )
    expect(missing).toEqual([])
  })

  it('opportunities: names software engineering internships only', () => {
    expect(answers.opportunities).toContain('software engineering internships')
    expect(answers.opportunities).not.toContain('Data Science')
  })

  // Catches the old summary coming back: it oversold coursework as
  // "compliance engines" and the AI work as "agentic".
  it('who: claims no "compliance engines" and nothing "agentic"', () => {
    const text = answers.who.toLowerCase()

    expect(text).not.toContain('compliance engines')
    expect(text).not.toContain('agentic')
  })
})

describe('retired wording', () => {
  // Catches the generic line the content rules forbid coming back in the
  // interests or any FAQ answer.
  it('says "solve real problems" in neither bio.interests nor any FAQ answer', () => {
    const found = [bio.interests, ...Object.values(answers)].filter((text) => /solve real problems/i.test(text))

    expect(found).toEqual([])
  })

  // Catches the tool's name typed in capitals again: it is "n8n". Every
  // file in src/data is read as text, so a new file is covered too.
  it('writes "n8n" in lower case everywhere in src/data', () => {
    const dir = new URL('../../src/data/', import.meta.url)
    const files = readdirSync(dir).filter((name) => name.endsWith('.js'))

    expect(files.length).toBeGreaterThan(0)
    expect(files.filter((name) => readFileSync(new URL(name, dir), 'utf8').includes('N8N'))).toEqual([])
  })
})

describe('certifications', () => {
  it('lists exactly the four kept certifications', () => {
    expect(certifications.map((c) => c.label)).toEqual([
      'ChatGPT Prompt Engineering for Developers',
      'IBM Generative AI Essentials',
      'IBM RAG for Enhanced AI Output',
      'Wells Fargo Software Engineering Job Simulation Certificate',
    ])
  })
})

describe('retired phrases', () => {
  const RETIRED = [
    'AI Concentration',
    'Artificial Intelligence concentration',
    'Math Minor',
    'Mathematics',
    'among 306',
    '2,205',
    'CS Rank',
    'Computer Science class',
    'Automation Developer Intern',
    'Top regional performer',
    'AI/ML lead',
    'Data Science',
    'Unleashing',
    'Student Productivity Tool',
    'Blender',
  ]

  // The prompt also carries projects, certifications and hard-coded rule
  // text that the data scan below never reads.
  it('appear nowhere in the assistant prompt', () => {
    const prompt = buildSystemPrompt().toLowerCase()

    const found = RETIRED.filter((p) => prompt.includes(p.toLowerCase()))
    expect(found).toEqual([])
  })

  it('appear nowhere in bio, about, setup, faq or project content', () => {
    const text = JSON.stringify({
      bio,
      experience,
      notes,
      paragraphs: about.paragraphs,
      aboutJobs: about.jobs,
      academics: about.academics,
      honors: about.honors,
      interests: about.interests,
      setup,
      answers,
      allProjects,
    }).toLowerCase()

    const found = RETIRED.filter((p) => text.includes(p.toLowerCase()))
    expect(found).toEqual([])
  })

  it('appear nowhere in the hero copy', () => {
    expect(hero, 'src/data/hero.js loads').not.toBeNull()
    expect([hero.label, hero.intro, hero.stats?.length].every(Boolean), 'label, intro and stats exported').toBe(true)
    const text = JSON.stringify({ label: hero.label, intro: hero.intro, stats: hero.stats }).toLowerCase()

    const found = RETIRED.filter((p) => text.includes(p.toLowerCase()))
    expect(found).toEqual([])
  })
})

describe('assistant prompt', () => {
  it('tells the model the corrected minor and class rank', () => {
    const prompt = buildSystemPrompt()
    expect(prompt).toContain('Minor: Business.')
    expect(prompt).toContain('Ranked #1 of 7,793 in his class by GPA.')
  })

  // Catches the SKILLS section reading only part of skills.js, so a visitor
  // asking about FastAPI or PostgreSQL hears that Mina has never used them.
  // Scoped to that section: projects and rule 4 already name some of these.
  it('lists stack skills and "Also used" tools in the SKILLS section', () => {
    const section = buildSystemPrompt().split('\nSKILLS\n')[1]?.split('\n\n')[0] ?? ''

    const missing = ['Spring Boot', 'three.js', 'FastAPI', 'PostgreSQL'].filter((s) => !section.includes(s))
    expect(missing).toEqual([])
  })
  // That the prompt reads `featured` and `sideQuests` (not the old tier
  // exports) is pinned in tests/lib/systemPrompt.test.js.

  // Catches the model being asked "what is he working on", "what is he
  // learning", "what keyboard" or "what was hard about it / is it finished"
  // with none of that in its context, or only part of the desk list given.
  it("gives the CURRENTLY lines, the whole desk setup and a featured project's hard part and status note", () => {
    const prompt = buildSystemPrompt()
    const civic = allProjects.find((p) => p.id === 'civic')

    const missing = [
      'CURRENTLY',
      now.building,
      now.learning,
      'ThinkPad P1 Gen 6',
      'Keychron K4',
      'Logitech MX Master 3S',
      civic.hardPart,
      civic.devNote,
    ].filter((s) => !prompt.includes(s))
    expect(missing).toEqual([])
  })
})

describe('clues to the easter eggs', () => {
  // Catches a hint going to the AI: it is a wink in the project window, not
  // a fact about the project, and the model would repeat it as one.
  it('keeps every project hint out of what the AI is told', () => {
    const hints = allProjects.map((p) => p.hint).filter(Boolean)
    const prompt = buildSystemPrompt()

    expect(hints.length).toBeGreaterThan(0)
    for (const hint of hints) expect(prompt).not.toContain(hint)
  })

  // Catches a clue anywhere in the page's data spelling out how to trigger
  // an easter egg ("type sudo", "type vroom").
  it('never names sudo or vroom in the data files', () => {
    const files = readdirSync(new URL('../../src/data/', import.meta.url)).filter((name) => name.endsWith('.js'))
    const naming = files.filter((name) =>
      /\bsudo\b|\bvroom\b/i.test(readFileSync(new URL(`../../src/data/${name}`, import.meta.url), 'utf8'))
    )

    expect(naming).toEqual([])
  })
})
