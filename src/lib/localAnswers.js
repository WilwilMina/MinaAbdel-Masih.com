/*
  localAnswers — answers a typed chat question from the site's own data
  files, with no network call. The chat uses it when the AI service cannot be
  reached, so a visitor still gets a real answer instead of an error.

  localAnswer(text) returns a string, or null when nothing matches. Matching
  is plain keyword spotting: lower-cased, punctuation ignored, whole words
  only. Rules are checked top to bottom and the first hit wins, so the
  specific ones (a project's name) sit above the general ones ("projects").

  Every answer is built from src/data, so it follows the data files. The
  project nicknames below are the one hand-kept list: add a line when a
  project is added.

  Personal topics (religion, origin, immigration status, health, politics,
  family, age, salary) are refused before anything else is matched, with one
  fixed line. It mirrors rule 8 of the AI's instructions
  (lib/systemPrompt.js), so the offline path is no looser than the AI.
*/
import { bio, experience } from '../data/bio.js'
import { interests } from '../data/about.js'
import { answers } from '../data/faq.js'
import { allProjects } from '../data/projects.js'
import { stack, alsoUsed, certifications } from '../data/skills.js'
import { now } from '../data/now.js'
import { setup } from '../data/setup.js'

// What visitors are likely to call each project, keyed by project id.
const NICKNAMES = {
  clarity: ['clarity'],
  civic: ['civic', 'honda', 'car'],
  pullup: ['pull up', 'pull ups', 'pullup', 'pullups', 'form checker'],
  apt: ['academic progress tracker', 'progress tracker', 'grade tracker'],
  rooted: ['rooted'],
  'stress-test': ['stress test'],
  'stock-intraday': ['intraday', 'stock api'],
  ugrep: ['ugrep', 'grep'],
  'world-cup': ['world cup', 'elo', 'fifa'],
  'access-control': ['access control', 'compliance engine'],
}

const list = (items) => items.join(', ')

// Lower case, with every run of punctuation or spaces turned into one space.
const plain = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Every skill by name ("react", "spring boot", "docker"), so "does he know
// Docker" is answered. One-letter names ("C") are left out: too easy to hit
// by accident.
const SKILL_NAMES = [...stack.map((s) => s.label), ...alsoUsed]
  .flatMap((label) => label.split('/'))
  .map(plain)
  .filter((name) => name.length > 1)

// An employer's full name or just its first word: "Zaki Technology", "Zaki".
const employerNames = (job) => [plain(job.org), plain(job.org).split(' ')[0]]
const EMPLOYERS = experience.flatMap(employerNames)

/* Questions the site does not answer, whatever else they mention. The terms
   are kept narrow on purpose, because this check runs before everything
   else: "health" alone would refuse a question about Rooted (a mental
   health journaling app), and "how old" alone one about the 2013 Civic. No
   religion or nationality is named: the topic words cover them evenly. */
const PERSONAL = [
  'religion', 'religious', 'faith',
  'ethnicity', 'ethnic', 'his race', 'what race', 'nationality', 'national origin', 'born',
  'where is he from', 'where is mina from',
  'citizen', 'citizenship', 'visa', 'sponsorship', 'immigration', 'immigrant',
  'work authorization', 'authorized to work',
  'his health', 'health condition', 'health issues', 'health problems', 'medical', 'illness',
  'diagnosis', 'disability', 'disabled',
  'politics', 'political', 'vote', 'votes',
  'gender', 'sexuality', 'sexual orientation', 'pregnant',
  'parents', 'mother', 'father', 'siblings', 'married', 'wife', 'girlfriend', 'dating', 'kids', 'children',
  'age', 'his age', 'how old is he', 'how old is mina', 'birthday', 'salary',
]
export const PERSONAL_REPLY =
  `That is not something this site covers. I can only answer questions about Mina's work and background as listed here. For anything else, email Mina at ${bio.email}.`

// The data files are written in Mina's voice; the assistant speaks about him.
const thirdPerson = (text) => text.replace(/\bmy\b/g, 'his').replace(/\bMy\b/g, 'His')

const describeProject = (p) =>
  `${p.title}: ${thirdPerson(p.desc)} Built with ${list(p.tags)}.`

// Only the job that was named, when one was; otherwise all of them.
const describeWork = (has) => {
  const named = experience.filter((job) => has(employerNames(job)))
  return (named.length ? named : experience)
    .map((job) => `${job.role} at ${job.org}: ${job.work[0]}`)
    .join(' ')
}

/* Each rule: the words or phrases that trigger it, and the answer it gives.
   `also` lists words of which one more must be present. A rule may answer
   null on purpose: that sends the visitor to the polite "I don't have that"
   line, which is better than a confident answer to a different question.
   Keep the terms narrow: everyday words ("work", "call", "learning") matched
   questions they had nothing to do with. */
const RULES = [
  {
    terms: ['website', 'site', 'portfolio', 'page'],
    also: ['build', 'built', 'made', 'make', 'himself', 'wrote', 'code', 'coded', 'use', 'used'],
    answer: () => answers.website,
  },
  {
    terms: ['chatbot', 'bot', 'assistant', 'gemini'],
    answer: () =>
      "This chat answers from the text on Mina's site. Typed questions are sent to Google's Gemini when it is available; otherwise the answer is matched from the site's own data.",
  },
  {
    terms: ['contact', 'email', 'reach', 'linkedin', 'github'],
    answer: () =>
      `The best way to reach Mina is the contact form on this site, or ${bio.email}. LinkedIn: ${bio.linkedin} GitHub: ${bio.github}`,
  },
  {
    terms: ['gpa', 'grades', 'rank', 'ranked', 'ranking'],
    answer: () => `Mina's GPA is ${bio.gpa}. ${bio.standing}.`,
  },
  {
    terms: ['school', 'university', 'college', 'major', 'minor', 'degree', 'study', 'studying', 'studies', 'graduate', 'graduates', 'graduation'],
    answer: () =>
      `Mina is studying for a ${bio.degree} at ${bio.school}, with a ${bio.minor} minor. He graduates in ${bio.graduation}.`,
  },
  {
    terms: ['certification', 'certifications', 'certificate', 'certificates', 'certified'],
    answer: () => `Certifications: ${list(certifications.map((c) => c.label))}.`,
  },
  // "What languages does he speak" is not about code, and the site does not say.
  { terms: ['speak', 'speaks', 'spoken'], answer: () => null },
  {
    // The last few stand in for the one-letter "C", which cannot be a term.
    terms: ['skill', 'skills', 'language', 'languages', 'stack', 'technologies', 'tech', 'tools', 'frameworks', 'programming', ...SKILL_NAMES, 'c language', 'know c', 'knows c', 'write c', 'use c'],
    answer: () =>
      `Mina's main stack: ${list(stack.map((s) => s.label))}. He has also used ${list(alsoUsed)}.`,
  },
  // Above the two rules below it: "is his resume available?" is about the
  // resume, and "is he looking for work now?" is about what he is seeking.
  {
    terms: ['resume', 'cv'],
    answer: () => 'The RESUME button at the top of this page opens his resume as a PDF.',
  },
  {
    terms: ['internship', 'internships', 'looking', 'seeking', 'available', 'availability', 'opportunity', 'opportunities'],
    answer: () => answers.opportunities,
  },
  {
    terms: ['currently', 'right now', 'lately', 'working on', 'these days', 'up to'],
    answer: () =>
      `Right now Mina is building ${thirdPerson(now.building)} and learning ${now.learning} (as of ${now.updated}).`,
  },
  {
    terms: ['setup', 'desk', 'laptop', 'keyboard', 'mouse', 'gear'],
    answer: () => `Mina's desk: ${list(setup.items.map((i) => `${i.value} (${i.label.toLowerCase()})`))}.`,
  },
  {
    terms: ['experience', 'job', 'jobs', 'employer', 'hire', 'hiring', 'strengths', ...EMPLOYERS],
    answer: describeWork,
  },
  {
    terms: ['hobby', 'hobbies', 'fun', 'free time', 'outside work', 'outside of work'],
    answer: () => `Outside of work: ${list(interests.map((i) => i.label))}.`,
  },
  {
    terms: ['project', 'projects', 'built', 'build', 'made'],
    answer: () => answers.projects,
  },
  {
    terms: ['who', 'about mina', 'about him', 'himself', 'introduce', 'background'],
    answer: () => answers.who,
  },
]

export function localAnswer(text) {
  // " what is his gpa " — padded so that every term can be matched as a
  // whole word or phrase with a simple includes().
  const padded = ` ${plain(text)} `
  const has = (terms) => terms.some((term) => padded.includes(` ${term} `))

  if (has(PERSONAL)) return PERSONAL_REPLY

  const project = allProjects.find((p) => has([plain(p.title), ...(NICKNAMES[p.id] || [])]))
  if (project) return describeProject(project)

  const rule = RULES.find((r) => has(r.terms) && (!r.also || has(r.also)))
  return rule ? rule.answer(has) : null
}
