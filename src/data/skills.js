/* Source of truth for the Skills section. Read by SkillsSection.jsx (the
   page), and by lib/systemPrompt.js, lib/localAnswers.js and lib/commands.js
   (what the chat can say about Mina's skills).

   `stack` is the short list shown as 3D orbs. `texture` is the logo placed on
   the orb; `icon` names the small glyph (a key of SKILL_ICONS in
   components/SkillIcon.jsx) used when the same skill is shown as a flat pill
   (phones, reduced motion, or while the 3D code loads).

   A skill with no `texture` is shown as a pill even on a desktop: a
   technology without its real logo does not get an orb. To give a new skill
   an orb, save a square PNG with a transparent background in public/tech/
   and add its path as `texture`. (The Spring Boot and three.js logos are
   the official SVGs from spring.io and threejs.org, rendered to PNG.)

   `short` is an optional shorter name for under the orb, where a long label
   would run into its neighbour.

   The orbs are laid out in two rows, so the order here is the reading order:
   left to right, top row first. */

export const stack = [
  { icon: 'java',     label: 'Java',                    texture: '/tech/java.png'       },
  { icon: 'python',   label: 'Python',                  texture: '/tech/python.png'     },
  { icon: 'c',        label: 'C',                       texture: '/tech/c.png'          },
  { icon: 'js',       label: 'JavaScript / TypeScript', texture: '/tech/js.png', short: 'JS / TS' },
  { icon: 'react',    label: 'React',                   texture: '/tech/react.png'      },
  { icon: 'leaf',     label: 'Spring Boot',             texture: '/tech/springboot.png' },
  { icon: 'cube',     label: 'three.js',                texture: '/tech/threejs.png'    },
  { icon: 'git',      label: 'Git',                     texture: '/tech/git.png'        },
  { icon: 'terminal', label: 'Claude Code',             texture: '/tech/claudecode.png' },
]

/* Tools Mina has used in a project or a job but that do not get an orb.
   Shown as one quiet line of text, and given to the assistant, so the words
   are still on the page for anyone searching for them. */
export const alsoUsed = [
  'HTML',
  'CSS',
  'FastAPI',
  'PostgreSQL',
  'JUnit',
  'Docker',
  'Jenkins',
  'Postman',
  'n8n',
  'GitHub',
  'VS Code',
  'Eclipse',
  'LaTeX',
]

/* All four appear on the resume. Shown as one line of text. */
export const certifications = [
  { label: 'ChatGPT Prompt Engineering for Developers'        },
  { label: 'IBM Generative AI Essentials'                     },
  { label: 'IBM RAG for Enhanced AI Output'                   },
  { label: 'Wells Fargo Software Engineering Job Simulation Certificate' },
]
