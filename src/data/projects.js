/* Source of truth for every project on the site. Read by:
     ProjectsSection.jsx   lays out the cards (QuestCard) and rows (SideQuest)
     ProjectModal.jsx      the detail window
     lib/progress.js       the scoreboard counts these ids
     lib/systemPrompt.js   what the AI is told about each project
     lib/localAnswers.js   the chat's offline answers
     lib/commands.js       the chat's "ls", "cat" and "open" commands

   `featured` are the four large cards; `sideQuests` are the six list rows.
   Every project opens the same detail window, which shows only the fields a
   project has. Side quests deliberately have no `built`, `hardPart` or
   `devNote`: Mina has not written them, and they must never be made up.

   Fields
     id          stable key; also what the scoreboard saves in the browser
     title       shown on the card, the row and the window's title bar
     category    featured only: the short label in the card's top-left
     kicker      the line above the title in the detail window
     summary     side quests only: the one line shown in the list row
     desc        what it is, in plain words
     built       what Mina built, one entry per bullet
     hardPart    the hard part
     hint        optional (needs `hardPart`): one small line under it, a nudge
                 towards an easter egg. Shown in the detail window only; the
                 AI is not told it.
     devNote     an honest one-line status note, in Mina's voice (optional:
                 the Pull-up Form Checker has none, at Mina's request)
     tags        the full stack, listed in the detail window
     cardTags    featured only: the three or four tags shown on the card
     screenshot  featured only: null shows a "coming soon" frame. To add a
                 real screenshot, save it as public/images/projects/<id>.webp
                 (WebP, about 1280px wide) and put that path here.
     github      repo URL; `repoLabel` renames the link (default "GitHub")
     demo        live demo URL
     video       demo video URL
     locked      true for course work whose source stays private */

export const featured = [
  {
    id: 'clarity',
    title: 'Clarity',
    category: 'TEAM HACKATHON',
    kicker: 'Team of 3 · NVIDIA × Red Hat Small Models Hack',
    desc: "Every city camera gets its own agent. When one spots a crime, it describes the suspect and relays that description to the cameras next door, so the chase can be followed from camera to camera.",
    built: [
      'The FastAPI and WebSocket event bus, which validates every event against JSON Schema.',
      'Per-camera agents that hand suspect descriptions to neighboring cameras.',
      'Most of the React and Leaflet live-chase dashboard.',
    ],
    hardPart:
      'Matching suspects without a model: weighted field-by-field log-odds, noisy-OR evidence combining, and travel-time checks between cameras.',
    devNote:
      "First alerts took 21.9 s; after a teammate's model warm-up fix, the first alert landed 1.59 s after detection.",
    tags: ['Python', 'FastAPI', 'WebSockets', 'React', 'Leaflet', 'vLLM'],
    cardTags: ['Python', 'FastAPI', 'React', 'vLLM'],
    screenshot: null,
    github: 'https://github.com/waliviqas/clarity-hackathon-n-r',
    repoLabel: 'Team repo',
    video: 'https://www.youtube.com/watch?v=VknNMVP4zog',
  },
  {
    id: 'civic',
    title: 'Honda Civic 3D Explorer',
    category: 'PERSONAL · LIVE DEMO',
    kicker: 'Personal · live demo',
    desc: 'My 2013 Civic in the browser. Open up areas of the car, click a part to learn what it does, and look up symptoms.',
    built: ['Every part modelled in three.js code, with no downloaded models.'],
    hardPart:
      "The engine view animates the R18's real 1-3-4-2 firing order and valve timing, taken from Honda's published specs.",
    hint: 'The chat knows that number too.',
    devNote: 'Desktop-only for now; mobile controls are next.',
    tags: ['JavaScript', 'three.js', 'Vite'],
    cardTags: ['JavaScript', 'three.js', 'Vite'],
    screenshot: null,
    github: 'https://github.com/WilwilMina/Honda-Civic3D-Model',
    demo: 'https://wilwilmina.github.io/Honda-Civic3D-Model/',
  },
  {
    id: 'pullup',
    title: 'Pull-up Form Checker',
    category: 'COMPUTER VISION',
    kicker: 'Computer vision',
    desc: 'Takes a video of pull-ups, counts the reps, judges each one for full range of motion, and writes out an annotated video and a JSON summary.',
    hardPart:
      'A hysteresis state machine for rep counting, the bar line estimated as a rolling median of wrist height, and head height measured in body-scale units. About 200 tests.',
    tags: ['Python', 'MediaPipe', 'OpenCV', 'NumPy', 'SciPy', 'pytest'],
    cardTags: ['Python', 'MediaPipe', 'OpenCV', 'pytest'],
    screenshot: null,
    github: 'https://github.com/WilwilMina/ComputerVisionPullUps',
  },
  {
    id: 'apt',
    title: 'Academic Progress Tracker',
    category: 'FULL-STACK · JAVA',
    kicker: 'Full-stack · Java',
    desc: 'Tracks weighted grades, GPA and deadlines across a semester.',
    built: ['A Spring Boot and PostgreSQL REST API with 20 endpoints.', 'A React dashboard.'],
    hardPart:
      'It calculates the score needed on the remaining work to hit a target grade, and flags when the target is no longer reachable.',
    devNote: 'AI Hub and Insights pages are still stubs; deploying the API is next.',
    tags: ['Java 21', 'Spring Boot', 'PostgreSQL', 'React', 'FullCalendar'],
    cardTags: ['Java 21', 'Spring Boot', 'PostgreSQL', 'React'],
    screenshot: null,
    github: 'https://github.com/WilwilMina/StudentProductivityTool',
  },
]

export const sideQuests = [
  {
    id: 'rooted',
    title: 'Rooted',
    kicker: 'IBM × NCCU AI Hackathon',
    summary: 'AI journaling app, built at the IBM × NCCU AI Hackathon.',
    desc: "A mental health journaling app that picks up on how you're feeling as you write, responds with prompts that fit your mood, and flags entries suggesting someone needs urgent help.",
    tags: ['Python', 'watsonx', 'LangChain', 'FastAPI', 'PostgreSQL', 'Docker', 'Redis', 'Streamlit'],
    github: 'https://github.com/WilwilMina/rooted',
  },
  {
    id: 'stress-test',
    title: 'Portfolio Stress Test',
    kicker: 'Team hackathon',
    summary: 'Crash and rally scenarios for your stock holdings.',
    desc: 'Shows what would happen to your stock portfolio if the market turned against you. Add your holdings and it generates realistic crash and rally scenarios, then shows what each one would do to your money.',
    tags: ['React 19', 'Python', 'Flask', 'Gemini 2.5 Flash', 'yfinance', 'REST API'],
    github: 'https://github.com/ktobia/Portfolio-Performance-Analysis',
    repoLabel: 'Team repo',
  },
  {
    id: 'stock-intraday',
    title: 'Stock Intraday API',
    summary: 'Daily stats from 15-minute stock bars, grouped by exchange timezone.',
    desc: "Enter a stock symbol and see daily stats built from its 15-minute price bars, grouped by the exchange's own timezone. A TypeScript Fastify API with a React front end, a swappable data provider, and a golden test that pins the output.",
    tags: ['TypeScript', 'Fastify', 'React', 'Vite'],
    github: 'https://github.com/WilwilMina/stock-intraday',
  },
  {
    id: 'ugrep',
    title: 'ugrep',
    summary: 'A regex engine and grep clone, written from scratch in C.',
    desc: 'A command-line tool that searches files for text patterns and highlights every match, like the Unix grep command. Built entirely from scratch, including the pattern-matching engine itself.',
    tags: ['C99', 'Regex Engine', 'Recursive Descent', 'Make'],
    locked: true,
  },
  {
    id: 'world-cup',
    title: 'FIFA 2026 Elo Model',
    summary: '5,000 Monte Carlo runs of the 2026 World Cup bracket.',
    desc: 'An Elo rating model that predicted the 2026 World Cup using only matches played before the tournament began. It simulated the 48-team bracket 5,000 times and ranked both eventual finalists in its top two — Spain at 26.6%, Argentina at 20.4%.',
    tags: ['Python', 'Elo Rating', 'Monte Carlo'],
    github: 'https://github.com/WilwilMina/fifa-world-cup-2026-model',
  },
  {
    id: 'access-control',
    title: 'Access Control Engine',
    summary: 'Java tool that flags improper access to medical records.',
    desc: "A tool for hospitals that reviews hundreds of thousands of medical-record access logs and flags anyone who opened a patient file they weren't supposed to.",
    tags: ['Java', 'JUnit', 'CSV I/O', 'Custom Data Structures'],
    locked: true,
  },
]

export const allProjects = [...featured, ...sideQuests]

/* Where a project's source lives. The one place that knows `locked` beats a
   GitHub URL and that '#' is a "not published yet" placeholder — the detail
   window and the assistant's prompt both ask here instead of re-deriving it.
     { kind: 'public', url }   real repo, link to it
     { kind: 'private' }       course project, source on request
     { kind: 'unpublished' }   no repo to link yet */
export function repoStatus(project) {
  if (project.locked) return { kind: 'private' }
  if (project.github && project.github !== '#') {
    return { kind: 'public', url: project.github }
  }
  return { kind: 'unpublished' }
}

/* The links to show for a project, in order: its repo, its live demo, then
   its demo video.
   A private project has none (the detail window points to Contact instead). */
export function projectLinks(project) {
  if (project.locked) return []

  const links = []
  const repo = repoStatus(project)
  if (repo.kind === 'public') links.push({ label: project.repoLabel ?? 'GitHub', url: repo.url })
  if (project.demo) links.push({ label: 'Live demo', url: project.demo })
  if (project.video) links.push({ label: 'Demo video', url: project.video })
  return links
}
