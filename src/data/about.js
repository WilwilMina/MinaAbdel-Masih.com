/* Copy for the About section, shown by AboutSection.jsx. The chat reads
   some of it too: `honors` and `interests` go to the AI (lib/systemPrompt.js),
   `interests` to the offline answers (lib/localAnswers.js), and `paragraphs`
   are what "cat about.txt" prints (lib/commands.js).

   The bio paragraphs are a draft for Mina to rewrite in his own words; edit
   them here and nothing else needs to change. Every fact in this file must
   match bio.js and the resume: tests/data/facts.test.js scans it for wording
   the site has retired. */

/* Shown in a square frame. Swap in a candid photo by saving it under
   public/images/ and changing `src` (a tall photo is cropped square). */
export const photo = {
  src: '/images/portrait.webp',
  alt: 'Mina Abdel-Masih',
}

export const paragraphs = [
  "I've worked the pharmacy counter at Walgreens since 2022. Most of the job is explaining something confusing to someone having a rough day, and that's shaped how I write code and docs.",
  "When my 2013 Civic needed work, I didn't understand what was under the hood, so I modelled the whole car until I did. Right now I'm building an app for my Coptic church so services and classes are easier to find.",
  'Off the keyboard: soccer, the gym, and family.',
]

/* One entry per employer, as shown on the page: the name, then a short line
   about the role. (bio.js has a fuller `experience` list, with what was done
   in each job, for the chat. Keep the two in step.) */
export const jobs = [
  {
    org: 'Walgreens',
    detail: 'Pharmacy Customer Service Associate, October 2022 to now, multiple-time Employee of the Month',
  },
  {
    org: 'Zaki Technology',
    detail: 'Freelance automation (insurance loss-alert pipeline: n8n, Gemini, Google Sheets)',
  },
]

/* Read as one line: degree, school, graduation, minor. */
export const academics = ['B.S. Computer Science', 'NC State', 'expected May 2028', 'Business minor']

export const honors = [
  { text: 'GPA 4.0 / Class Rank #1 of 7,793' },
  { text: "Dean's List every semester, Fall 2024 to Spring 2026" },
  { text: 'Henry B. Rowe Jr. Scholar, Robert F. & Romaine S. Angel Scholar, NCRMA Scholar' },
  { text: 'HackPack, AI Club, App Dev Club, Oriental Orthodox Club, Coptic & Arab Student Associations, Society of Sales Engineers' },
]

/* Not shown on the page as a list (the last bio paragraph names three of
   them); kept for the chat, so it can answer "what does Mina do outside
   work". Anything the bio paragraph names must also be here. */
export const interests = [
  { label: 'Soccer' },
  { label: 'Music' },
  { label: 'Working Out' },
  { label: 'Family' },
  { label: 'Community' },
]
