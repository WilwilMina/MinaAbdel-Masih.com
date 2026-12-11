/* Canned questions and answers for the chat widget's FAQ mode — consumed by
   ChatWidget.jsx. This path never touches the network.

   The answers restate facts that also live in bio.js and projects.js, and
   they are written by hand. When a project is added, removed or renamed, or
   what Mina is looking for changes, update the matching answer here too: the
   Gemini path follows the data files automatically, this one does not.

   Every question's `key` needs an entry in `answers` — tests/data/faq.test.js
   fails if one is missing. */

export const questions = [
  { key: 'who',           text: 'Who is Mina?',              icon: 'fa-user'            },
  { key: 'projects',      text: 'What has Mina built?',      icon: 'fa-diagram-project' },
  { key: 'opportunities', text: 'What is Mina looking for?', icon: 'fa-briefcase'       },
  { key: 'website',       text: 'Did Mina build this site?', icon: 'fa-robot'           },
]

export const answers = {
  who: "Mina is a Computer Science student at NC State with a Business minor and a 4.0/4.0 GPA, ranked #1 of 7,793 in his class. He builds full-stack systems and AI applications — from Java compliance engines to Spring Boot + React apps to agentic AI backends.",
  projects: "A few highlights: an Access Control Compliance Engine in Java that parses 262,000+ records; a full-stack Student Productivity Tool with a Spring Boot backend and React frontend; and Rooted, an agentic AI journaling app built at the IBM × NCCU AI Hackathon.",
  opportunities: "Mina is seeking Summer 2027 software engineering internships — especially roles involving full-stack development, AI, and building products that solve real problems.",
  website: "Yes! Mina built this site with React and Vite, designing the layout and animations himself. He used AI tools to move faster and polish the details — he sees AI as a way to push good projects further.",
}
