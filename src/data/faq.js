/* The chat's quick questions and their answers. ChatWindow.jsx shows the
   questions as buttons, lib/useChatSession.js gives the answers, and
   lib/localAnswers.js reuses them when a typed question means the same
   thing. This path never touches the network.

   The answers restate facts that also live in bio.js and projects.js, and
   they are written by hand. When a project is added, removed or renamed, or
   what Mina is looking for changes, update the matching answer here too: the
   Gemini path follows the data files automatically, this one does not.

   Every question's `key` needs an entry in `answers` — tests/data/faq.test.js
   fails if one is missing. */

export const questions = [
  { key: 'who',           text: 'Who is Mina?'              },
  { key: 'projects',      text: 'What has Mina built?'      },
  { key: 'opportunities', text: 'What is Mina looking for?' },
  { key: 'website',       text: 'Did Mina build this site?' },
]

export const answers = {
  who: "Mina is a Computer Science student at NC State with a Business minor and a 4.0/4.0 GPA, ranked #1 of 7,793 in his class. He builds full-stack systems and AI applications: a team hackathon system that relays a suspect's description between city cameras, a 3D model of his Civic in the browser, and a Spring Boot and React grade tracker.",
  projects: "A few highlights: Clarity, a team hackathon project where city cameras relay a suspect's description to each other in real time; the Honda Civic 3D Explorer, his 2013 Civic modelled part by part in three.js; a Pull-up Form Checker that counts reps and judges range of motion from video; and the Academic Progress Tracker, a Spring Boot and PostgreSQL API with a React dashboard. Earlier work includes Rooted, an AI journaling app built at the IBM × NCCU AI Hackathon.",
  opportunities: "Mina is seeking Summer 2027 software engineering internships — especially roles in full-stack development, applied AI or real-time systems.",
  website: "Yes! Mina built this site with React and Vite, designing the layout and animations himself. He used AI tools to move faster and polish the details — he sees AI as a way to push good projects further.",
}
