/*
  secretCommands — what the secret full-screen terminal understands. It is
  the chat's command set (lib/commands.js) plus a few of its own, and unlike
  the chat it has no assistant behind it: everything typed is a command.

  runSecretCommand(input, cwd, explored) always returns an object, in the
  same shape as lib/commands.js, with one more key:
    exit   true when the visitor asked to leave ("exit")
  `explored` is the list of project ids already opened; "ls projects" marks
  those with [x].

  Its own commands:
    resume    opens the resume (same as "open resume.pdf")
    contact   prints the contact details (same as "cat ~/contact.txt")
    quote     prints the quote from data/quote.js
    exit      leaves secret mode
  Anything it does not know: "command not found".
*/
import { quote } from '../data/quote.js'
import { COMMAND_NAMES, runCommand } from './commands.js'

export const SECRET_HELP = `Commands:
ls           list what is here
ls projects  projects, [x] = explored
cd <folder>  enter a folder
cd ..        go back
pwd          where you are
cat <file>   read a file
open <name>  open a project
resume       open the resume
contact      how to reach Mina
quote        a line worth keeping
whoami       who you are
clear        clear the screen
exit         back to the normal site`

// Commands typed on their own, with no argument.
const OWN = {
  exit: () => ({ output: '', exit: true }),
  help: () => ({ output: SECRET_HELP }),
  resume: (cwd) => runCommand('open resume.pdf', cwd),
  contact: (cwd) => runCommand('cat ~/contact.txt', cwd),
  quote: () => ({ output: `"${quote.text}"\n  ${quote.author}` }),
  whoami: () => ({ output: 'root. You found the secret, so you get the keys.' }),
}

export function runSecretCommand(input, cwd, explored = []) {
  const text = String(input).trim()
  if (!text) return { output: '' }

  const words = text.toLowerCase().split(/\s+/)
  const name = words[0]
  if (name === 'sudo') return { output: 'You are already root in here.' }
  // Flags are ignored, as the chat's commands ignore them: "whoami -a" must
  // still answer root here, not fall through to the chat's "guest".
  const onItsOwn = words.slice(1).every((word) => word.startsWith('-'))
  if (onItsOwn && Object.hasOwn(OWN, name)) return OWN[name](cwd)

  // The help advertises "ls projects", so it works from inside the projects
  // folder too, where a plain shell would find no folder of that name.
  const typed = /^ls\s+projects\/?$/i.test(text) ? 'ls ~/projects' : text

  const result = runCommand(typed, cwd, { explored })
  if (result) return result
  // A real command that was given something it cannot use ("ls a b").
  if (COMMAND_NAMES.includes(name) || Object.hasOwn(OWN, name)) {
    return { output: `${name}: bad arguments. try 'help'` }
  }
  return { output: `command not found: ${name}. try 'help'` }
}
