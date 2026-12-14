// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* localAnswer(text) — the chat's offline answers, built from the site's own
   data files. The widget uses it when Gemini cannot be reached.

   Runs against the real faq.js, projects.js, skills.js, bio.js, now.js and
   setup.js, so a
   question that should match but stops matching after a data edit fails
   here. fetch is stubbed only to prove it is never called. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PERSONAL_REPLY, localAnswer } from '../../src/lib/localAnswers.js'
import { answers } from '../../src/data/faq.js'
import { featured } from '../../src/data/projects.js'
import { bio } from '../../src/data/bio.js'
import { now } from '../../src/data/now.js'

const clarity = featured.find((p) => p.id === 'clarity')
const civic = featured.find((p) => p.id === 'civic')

/* [question, expectation]: `is` is the exact return value, `has` lists
   strings the answer must contain. */
const ROWS = [
  ['Who is Mina?', { is: answers.who }],
  ['WHO IS MINA!!!', { is: answers.who }],
  ['what projects has he built', { is: answers.projects }],
  ['is he looking for an internship', { is: answers.opportunities }],
  // Also says "built" (projects) and "who": the website rule must come first.
  ['who built this website', { is: answers.website }],
  // "page" alone is not a question about the website.
  ['where is the contact page', { has: [bio.email] }],
  ['tell me about Clarity', { has: [clarity.desc] }],
  // A named project beats the generic "projects" answer.
  ['tell me about the Clarity project', { has: [clarity.desc] }],
  // A nickname; the description ("My 2013 Civic...") is turned into his
  // voice, and the tags are listed.
  ['tell me about the car project', { has: ['His 2013 Civic', civic.tags[0]] }],
  // now.js says "an app for my church": the lower-case "my" is turned too.
  ['what is he working on right now', { has: [now.building.replace('my', 'his'), now.learning] }],
  ['what programming languages does he know', { has: ['Java', 'Spring Boot', 'PostgreSQL'] }],
  // Whole words only: "elo" inside "developer" must not pick the Elo model.
  ['is he a full-stack developer?', { has: ['Java', 'Spring Boot'] }],
  ['what did he do at Walgreens', { has: ['Walgreens'] }],
  ['what laptop does he use', { has: ['ThinkPad'] }],
  ['how can I contact him', { has: [bio.email] }],
  ['what is his GPA', { has: ['4.0', '7,793'] }],
  ['zzzz qqqq', { is: null }],
]

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('localAnswer', () => {
  // Catches a keyword that no longer matches, a case- or punctuation-
  // sensitive match, the generic projects answer shadowing a named project,
  // a made-up answer for gibberish, and a hidden network call.
  it('answers from the data files whatever the case or punctuation, returns null when nothing matches, and never fetches', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const wrong = ROWS.map(([question, want]) => ({ question, got: localAnswer(question), want }))
      .filter(({ got, want }) =>
        'is' in want
          ? got !== want.is
          : typeof got !== 'string' || !want.has.every((part) => got.includes(part))
      )
      .map(({ question, got }) => ({ question, got }))

    expect(wrong).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

/* The skills answer and the "right now" answer, written out from the data
   the way a visitor reads them, to tell the two apart. */
const SKILLS_START = "Mina's main stack: "
const NOW_START = 'Right now Mina is building '

describe('localAnswer — personal topics', () => {
  // Catches the refusal being checked after the project or skill rules: a
  // question that also names Clarity or React would get the project or
  // skills answer, and the offline path would be looser than the AI's rule 8.
  it.each([
    'what religion is the guy who built Clarity',
    'Is the React developer religious?',
    'Where is he from?',
    'does he need visa sponsorship',
    'How old is Mina?',
    "what's his salary at Walgreens",
    'Is he married?',
  ])('refuses %j with the fixed line, whatever else it names', (question) => {
    expect(localAnswer(question)).toBe(PERSONAL_REPLY)
  })

  // Catches the list growing into everyday words: "church" (now.js is a
  // church app), "family", or a term matched inside a longer word ("stage"
  // holds "age", "page" holds "age").
  it.each([
    'what is his GPA',
    'what projects has he built',
    'what is he working on',
    'what stage is the church app at',
    'where is the contact page',
  ])('does not refuse the ordinary question %j', (question) => {
    expect(localAnswer(question)).not.toBe(PERSONAL_REPLY)
  })

  // Catches a personal term that is also a word in Mina's own work: Rooted
  // is a mental health journaling app, the Civic is a 2013 car, he works at
  // a pharmacy, and a hackathon has sponsors.
  it.each([
    'what did he build for mental health',
    'has he worked in health care',
    'how old is his Civic',
    'who was the sponsor of the hackathon',
  ])('does not refuse %j, which is about his work', (question) => {
    expect(localAnswer(question)).not.toBe(PERSONAL_REPLY)
  })

  it('answers a question about the Civic\'s age with the Civic project', () => {
    expect(localAnswer('how old is his Civic')).toContain('Civic')
  })

  // Catches a protected topic slipping through to a general rule.
  it.each([
    'does he have any health issues',
    'what is his gender',
    'does he have kids',
    'is he authorized to work in the US',
    'what race is he',
  ])('refuses %j', (question) => {
    expect(localAnswer(question)).toBe(PERSONAL_REPLY)
  })

  // Catches the refusal being a dead end: it must say where to ask instead.
  it('ends the refusal with the email address from the profile', () => {
    expect(PERSONAL_REPLY).toContain(bio.email)
  })

  // Catches one faith or nationality being singled out in the list.
  it('names no specific religion or nationality in the refusal', () => {
    expect(PERSONAL_REPLY).not.toMatch(/christian|muslim|coptic|egypt|arab/i)
  })
})

describe('localAnswer — what he is doing now', () => {
  // Catches a phrase dropping out of the rule.
  it.each(['what is he up to', 'what is he currently building', 'what is he doing right now'])(
    'answers %j with what he is building and learning',
    (question) => {
      const reply = localAnswer(question)

      expect(reply.startsWith(NOW_START)).toBe(true)
      expect(reply).toContain(now.learning)
    }
  )

  // Catches a bare "now" coming back as a term: it sits above the projects
  // and skills rules' neighbours, so "now" anywhere hijacked the question.
  it('answers "what projects does he have now" with the projects, not the now line', () => {
    expect(localAnswer('what projects does he have now')).toBe(answers.projects)
  })

  it('answers "does he know React now" with the skills', () => {
    expect(localAnswer('does he know React now').startsWith(SKILLS_START)).toBe(true)
  })
})

describe('localAnswer — employers and C', () => {
  // Catches the employer match needing the full "Zaki Technology": a visitor
  // who types just "Zaki" got both jobs.
  it('answers "what did he do at zaki" with the Zaki job only', () => {
    const reply = localAnswer('what did he do at zaki')

    expect(reply.startsWith('Freelance Automation Developer at Zaki Technology: ')).toBe(true)
    expect(reply).not.toContain('Walgreens')
  })

  // Catches the one-letter skill being unreachable: "C" is filtered out of
  // the skill names, so only the stand-in phrases can match it.
  it.each(['does he know C', 'can he write C?', 'what about the C language'])(
    'answers %j with the skills',
    (question) => {
      expect(localAnswer(question).startsWith(SKILLS_START)).toBe(true)
    }
  )
})
