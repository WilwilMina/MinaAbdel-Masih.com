/*
  commands — the handful of terminal commands the chat prompt understands:
  help, ls, cd, pwd, cat, open, whoami, clear. They treat the site as a tiny
  file system built from src/data:

    ~/projects/<project id>   one entry per project
    ~/about.txt  ~/skills.txt  ~/contact.txt  ~/resume.pdf

  runCommand(input, cwd) returns null when the input is not a command (it is
  then an ordinary question for the assistant), otherwise an object:
    output   text to print (may be empty)
    cwd      the folder to move to, when the command changes it
    clear    true to empty the screen
    open     { project: id } or { url } for the caller to open

  A third argument, { explored }, is a list of project ids already opened.
  When it is given, listing the projects folder prints a checklist, one
  project per line: "[x] clarity" or "[ ] clarity". The secret terminal
  (lib/secretCommands.js) uses that; the chat does not.

  `cwd` is HOME or PROJECTS. Nothing here touches the network or the page;
  the caller (lib/useChatSession.js) carries out `open`.

  Two lines are deliberate clues to the easter eggs and must stay vague: the
  help text says not every command is listed, and whoami says the visitor
  has no root access. Neither names the command that opens the terminal.

  Input only counts as a command when it starts with a command word AND has a
  command's shape, so "help me understand his projects" and "open to
  relocating?" still reach the assistant. Command words and paths are not
  case-sensitive: phone keyboards capitalise the first letter.
*/
import { bio } from '../data/bio.js'
import { paragraphs } from '../data/about.js'
import { allProjects, projectLinks } from '../data/projects.js'
import { stack, alsoUsed } from '../data/skills.js'

export const HOME = '~'
export const PROJECTS = '~/projects'

const FILES = ['about.txt', 'skills.txt', 'contact.txt', 'resume.pdf']

const HELP = `Commands:
ls           list what is here
cd <folder>  enter a folder
cd ..        go back
cat <file>   read a file
open <name>  open a project
pwd          where you are
whoami       who you are
clear        clear the screen
help         this list
Not every command is listed.
Or just ask a question in plain words.`

const findProject = (name) => allProjects.find((p) => p.id === name)

/* What a path points at, seen from `cwd`: { dir }, { project }, { file } or
   null. "projects/clarity", "~/projects/clarity", "./clarity" and plain
   "clarity" (when already in the projects folder) all name the same thing. */
function resolve(rawPath, cwd) {
  const path = rawPath.toLowerCase()
  // There are only two levels, so "../x" always means "x, seen from home".
  if (path.startsWith('../')) return resolve(`~/${path.slice(3)}`, cwd)

  const fromHome = path.startsWith('~') || path.startsWith('/')
  const clean = path.replace(/^(~\/?|\.\/|\/)/, '').replace(/\/$/, '')
  const base = fromHome ? HOME : cwd

  if (clean === '') return { dir: base }
  if (clean === '..') return { dir: HOME }
  if (clean === '.') return { dir: cwd }
  if (clean === 'projects' && base === HOME) return { dir: PROJECTS }

  if (clean.startsWith('projects/') && base === HOME) {
    const project = findProject(clean.slice('projects/'.length))
    return project ? { project } : null
  }
  if (base === PROJECTS) {
    const project = findProject(clean)
    return project ? { project } : null
  }
  return FILES.includes(clean) ? { file: clean } : null
}

function listing(dir, explored) {
  if (dir !== PROJECTS) return ['projects/', ...FILES].join('  ')
  if (!explored) return allProjects.map((p) => p.id).join('  ')
  return allProjects.map((p) => `${explored.includes(p.id) ? '[x]' : '[ ]'} ${p.id}`).join('\n')
}

const readProject = (p) =>
  [
    p.title,
    p.desc,
    `Stack: ${p.tags.join(', ')}`,
    ...projectLinks(p).map((link) => `${link.label}: ${link.url}`),
    `Type "open ${p.id}" for the full write-up.`,
  ].join('\n')

const readFile = {
  'about.txt': () => paragraphs.join('\n\n'),
  'skills.txt': () =>
    `Main stack: ${stack.map((s) => s.label).join(', ')}\nAlso used: ${alsoUsed.join(', ')}`,
  'contact.txt': () => `Email: ${bio.email}\nLinkedIn: ${bio.linkedin}\nGitHub: ${bio.github}`,
  'resume.pdf': () => 'cat: resume.pdf is a PDF. Try "open resume.pdf".',
}

const COMMANDS = {
  help: () => ({ output: HELP }),
  pwd: (_, cwd) => ({ output: cwd.replace('~', '/home/mina') }),
  // "no root access" is a nudge towards the secret terminal (lib/secrets.js).
  whoami: () => ({ output: 'guest (no root access). Type "cat about.txt" to meet Mina.' }),
  clear: () => ({ output: '', clear: true }),

  ls: (arg, cwd, { explored } = {}) => {
    const target = arg ? resolve(arg, cwd) : { dir: cwd }
    if (!target) return { output: `ls: ${arg}: no such file or folder` }
    if (target.dir) return { output: listing(target.dir, explored) }
    return { output: target.file ?? target.project.id }
  },

  cd: (arg, cwd) => {
    const target = arg ? resolve(arg, cwd) : { dir: HOME }
    if (!target) return { output: `cd: ${arg}: no such folder` }
    if (!target.dir) return { output: `cd: ${arg}: not a folder` }
    return { output: '', cwd: target.dir }
  },

  cat: (arg, cwd) => {
    if (!arg) return { output: 'cat: which file? Type "ls" to see what is here.' }
    const target = resolve(arg, cwd)
    if (!target) return { output: `cat: ${arg}: no such file. Type "ls" to see what is here.` }
    if (target.dir) return { output: `cat: ${arg}: is a folder. Try "cd ${arg}".` }
    return { output: target.project ? readProject(target.project) : readFile[target.file]() }
  },

  open: (arg, cwd) => {
    if (!arg) return { output: 'open: which one? Try "open clarity" or "open resume.pdf".' }
    // A project or the resume can be opened by name from any folder.
    const name = arg.toLowerCase() === 'resume' ? 'resume.pdf' : arg
    const byName = findProject(name.toLowerCase())
    const target = resolve(name, cwd) ?? resolve(name, HOME) ?? (byName ? { project: byName } : null)
    if (target?.project) {
      return { output: `Opening ${target.project.title}...`, open: { project: target.project.id } }
    }
    if (target?.file === 'resume.pdf') return { output: 'Opening the resume...', open: { url: bio.resume } }
    if (target?.file) return { output: `open: ${arg} is a text file. Try "cat ${arg}".` }
    if (target?.dir) return { output: `open: ${arg} is a folder. Try "cd ${arg}".` }
    return { output: `open: ${arg}: not found. Type "ls ~/projects" for the list.` }
  },
}

export const COMMAND_NAMES = Object.keys(COMMANDS)

// Commands that take no argument only count when typed on their own.
const BARE = ['help', 'pwd', 'whoami', 'clear']

export function runCommand(input, cwd = HOME, options = {}) {
  // "cd.." without the space is a common slip; read it as "cd ..".
  const words = String(input).trim().replace(/^cd\.\./i, 'cd ..').split(/\s+/)
  const name = words[0].toLowerCase()
  if (!Object.hasOwn(COMMANDS, name)) return null

  // Flags such as "-la" are accepted and ignored.
  const args = words.slice(1).filter((word) => !word.startsWith('-'))
  if (args.length > (BARE.includes(name) ? 0 : 1)) return null
  // A question mark means it was a question, not a path.
  if (args[0]?.includes('?')) return null

  return COMMANDS[name](args[0], cwd, options)
}
