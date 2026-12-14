// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* runSecretCommand(input, cwd, explored) — the commands of the secret
   terminal ("MINA OS"). Unlike runCommand it never returns null: every line
   gets an answer, so the result is always { output, cwd?, clear?, open? },
   plus `exit: true` for "exit".

   Runs against the real data files (bio.js, quote.js, projects.js). Expected
   values are written by hand or read from the data, never from the code
   under test (except SECRET_HELP, which `help` must return as is). */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOME, PROJECTS, runCommand } from '../../src/lib/commands.js'
import { SECRET_HELP, runSecretCommand } from '../../src/lib/secretCommands.js'
import { bio } from '../../src/data/bio.js'
import { quote } from '../../src/data/quote.js'

/* A whole word, not part of a longer one ("ls" is not in "else"). */
const word = (w) => new RegExp(`(?<![\\w-])${w}(?![\\w-])`, 'i')

const ALL_UNEXPLORED = [
  '[ ] clarity',
  '[ ] civic',
  '[ ] pullup',
  '[ ] apt',
  '[ ] rooted',
  '[ ] stress-test',
  '[ ] stock-intraday',
  '[ ] ugrep',
  '[ ] world-cup',
  '[ ] access-control',
].join('\n')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('runSecretCommand', () => {
  // Catches a command missing from the secret help screen, or help printing
  // the chat's help (which has no resume, contact, quote or exit).
  it('help returns SECRET_HELP, which names every secret-terminal command', () => {
    const names = ['ls', 'cd', 'cat', 'open', 'resume', 'contact', 'quote', 'whoami', 'clear', 'exit']

    expect(runSecretCommand('help', HOME, [])).toEqual({ output: SECRET_HELP })
    expect(runSecretCommand('HELP', HOME, [])).toEqual({ output: SECRET_HELP })
    expect(names.filter((name) => !word(name).test(SECRET_HELP))).toEqual([])
  })

  // Catches whoami falling through to the chat's "guest" answer.
  it('whoami answers root', () => {
    expect(runSecretCommand('whoami', HOME, []).output).toMatch(/^root/)
  })

  // Catches a flag sending whoami or help to the chat's versions, which say
  // "guest (no root access)" and "ask a question" inside the root terminal.
  it('whoami and help ignore flags and still give the terminal\'s own answers', () => {
    expect(runSecretCommand('whoami -a', HOME, []).output).toMatch(/^root/)
    expect(runSecretCommand('help -a', HOME, [])).toEqual({ output: SECRET_HELP })
  })

  // Catches the explored list not being passed through (every project [ ]),
  // or the plain one-line listing coming back.
  it('ls projects shows the checklist from the explored ids, and all [ ] by default', () => {
    expect(runSecretCommand('ls projects', HOME, ['civic', 'access-control']).output).toBe(
      ALL_UNEXPLORED.replace('[ ] civic', '[x] civic').replace('[ ] access-control', '[x] access-control')
    )
    expect(runSecretCommand('ls projects', HOME).output).toBe(ALL_UNEXPLORED)
  })

  // The help advertises "ls projects" with no folder caveat. Catches it
  // failing (no "projects" folder inside ~/projects) or falling back to the
  // plain listing once the visitor has cd'd in, and the trailing slash or
  // extra spaces a visitor may type.
  it.each(['ls projects', 'LS  projects/'])('"%s" from inside ~/projects prints the same checklist as from home', (input) => {
    expect(runSecretCommand(input, PROJECTS, ['clarity']).output).toBe(
      ALL_UNEXPLORED.replace('[ ] clarity', '[x] clarity')
    )
  })

  // Catches open not handing the project to the caller, and an unknown name
  // still returning an open action.
  it('open <id> asks to open that project; an unknown name is "not found" with nothing to open', () => {
    expect(runSecretCommand('open clarity', HOME, []).open).toEqual({ project: 'clarity' })

    const missing = runSecretCommand('open nope', HOME, [])
    expect(missing.output).toMatch(/open: .*not found/)
    expect(missing).not.toHaveProperty('open')
  })

  // Catches a typed-in resume path instead of bio.resume.
  it('resume opens bio.resume', () => {
    expect(runSecretCommand('resume', HOME, []).open).toEqual({ url: bio.resume })
  })

  // Catches contact or quote printing a typed-in copy that drifts from the data.
  it('contact prints the email, LinkedIn and GitHub from bio.js, and quote prints the quote and its author', () => {
    const contact = runSecretCommand('contact', HOME, []).output
    const said = runSecretCommand('quote', HOME, []).output

    expect([bio.email, bio.linkedin, bio.github].filter((part) => !contact.includes(part))).toEqual([])
    expect(said).toContain(quote.text)
    expect(said).toContain(quote.author)
  })

  // Catches exit being case-sensitive (phone keyboards capitalise), clear and
  // exit setting each other's flag, or a word typed after them still counting.
  it('clear and exit only on their own, in any case', () => {
    expect(runSecretCommand('clear', HOME, [])).toMatchObject({ clear: true })
    expect(runSecretCommand('clear', HOME, [])).not.toHaveProperty('exit')
    expect(runSecretCommand('exit', HOME, [])).toMatchObject({ exit: true })
    expect(runSecretCommand('EXIT', HOME, [])).toMatchObject({ exit: true })
    expect(runSecretCommand('  Exit  ', HOME, [])).toMatchObject({ exit: true })
    expect(runSecretCommand('exit', HOME, [])).not.toHaveProperty('clear')
    expect(runSecretCommand('exit now', HOME, [])).not.toHaveProperty('exit')
    expect(runSecretCommand('clear all', HOME, [])).not.toHaveProperty('clear')
  })

  // Catches the shared commands drifting from the chat's: cd not moving,
  // pwd ignoring the folder, cat printing something else.
  it('cd, pwd and cat behave exactly as in the chat', () => {
    expect(runSecretCommand('cd projects', HOME, [])).toEqual(runCommand('cd projects', HOME))
    expect(runSecretCommand('pwd', PROJECTS, []).output).toBe('/home/mina/projects')
    expect(runSecretCommand('cat about.txt', HOME, [])).toEqual(runCommand('cat about.txt', HOME))
  })

  it('sudo, with or without arguments, says you are already root', () => {
    expect(runSecretCommand('sudo', HOME, [])).toEqual({ output: 'You are already root in here.' })
    expect(runSecretCommand('sudo rm -rf /', HOME, []).output).toBe('You are already root in here.')
  })

  // Catches a silent blank for a typo, the message using the whole line or
  // the original case, and names every object inherits ("constructor")
  // being looked up as commands.
  it('an unknown first word gets exactly "command not found: <word>. try \'help\'"', () => {
    const got = ['foo bar', 'FOO', 'nonsense', 'constructor'].map((input) => runSecretCommand(input, HOME, []).output)

    expect(got).toEqual([
      "command not found: foo. try 'help'",
      "command not found: foo. try 'help'",
      "command not found: nonsense. try 'help'",
      "command not found: constructor. try 'help'",
    ])
  })

  // In the chat these fall through to the assistant; here there is none, so
  // they must still get an answer instead of a blank line or a crash.
  it('a known command with arguments it does not take says "<word>: bad arguments. try \'help\'"', () => {
    expect(runSecretCommand('help me please', HOME, []).output).toBe("help: bad arguments. try 'help'")
    expect(runSecretCommand('ls a b', HOME, []).output).toBe("ls: bad arguments. try 'help'")
  })

  // Same rule for the terminal's own commands, which the chat does not know.
  // Catches "exit now" or "quote me" being told the command does not exist
  // when it does.
  it('its own commands given an argument also say "<word>: bad arguments. try \'help\'"', () => {
    const got = ['exit now', 'Resume please', 'contact x', 'quote me'].map((input) => runSecretCommand(input, HOME, []).output)

    expect(got).toEqual([
      "exit: bad arguments. try 'help'",
      "resume: bad arguments. try 'help'",
      "contact: bad arguments. try 'help'",
      "quote: bad arguments. try 'help'",
    ])
  })

  // The visitor may have cd'd into projects first. Catches resume or contact
  // resolving their file relative to the current folder, where it is not.
  it('resume and contact still work from inside the projects folder', () => {
    expect(runSecretCommand('resume', PROJECTS, []).open).toEqual({ url: bio.resume })
    expect(runSecretCommand('contact', PROJECTS, []).output).toContain(bio.email)
  })

  it('empty or whitespace input returns an empty output and nothing else', () => {
    expect(runSecretCommand('', HOME, [])).toEqual({ output: '' })
    expect(runSecretCommand('   ', HOME, [])).toEqual({ output: '' })
  })

  // The contract the terminal relies on: it never has to null-check.
  // Catches a null or undefined result for anything typed, and any network use.
  it('always returns an object with a string output, and never fetches', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const inputs = [
      'help', 'whoami', 'ls', 'ls projects', 'cd projects', 'pwd', 'cat about.txt', 'open clarity', 'open',
      'resume', 'contact', 'quote', 'clear', 'exit', 'sudo', 'what is this?', 'open to relocating?',
      'toString', 'ls one two', '?', 'x'.repeat(500), 'héllo wörld 🚀',
    ]

    const bad = inputs.filter((input) => {
      const got = runSecretCommand(input, HOME, [])
      return got === null || typeof got !== 'object' || typeof got.output !== 'string'
    })

    expect(bad).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
