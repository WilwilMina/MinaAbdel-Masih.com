// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* localAnswer(text) — the chat's offline answers, built from the site's own
   data files. The widget uses it when Gemini cannot be reached.

   Runs against the real faq.js, projects.js, skills.js, bio.js, now.js and
   setup.js, so a
   question that should match but stops matching after a data edit fails
   here. fetch is stubbed only to prove it is never called. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localAnswer } from '../../src/lib/localAnswers.js'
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
