// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* runCommand(input, cwd) — the eight terminal commands the chat prompt
   understands (help, ls, cd, pwd, cat, open, whoami, clear), run against a
   tiny pretend file system:

     ~            projects/  about.txt  skills.txt  contact.txt  resume.pdf
     ~/projects   one entry per project id

   Pure: it returns what to print and what to do ({ output, cwd?, clear?,
   open? }) and the widget does the rest. Runs against the real data files
   (projects.js, about.js, skills.js, bio.js), so a file whose contents stop
   following the data fails here. fetch is stubbed only to prove it is never
   called.

   Rows are [input, cwd, want]. A cwd of undefined calls runCommand(input)
   with no folder, to prove the default is HOME. `want` keys:
     output   the exact output
     has      strings (substring) or RegExps the output must contain
     lacks    strings or RegExps the output must not contain
     nonEmpty the output must have visible text
     cwd      the returned folder
     open     the returned open target (deep equal)
     clear    must be true
     absent   keys the result must not have at all
     only     the result's keys, exactly
     same     [input, cwd] whose result this one must equal */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COMMAND_NAMES, HOME, PROJECTS, runCommand } from '../../src/lib/commands.js'
import { allProjects } from '../../src/data/projects.js'
import { paragraphs } from '../../src/data/about.js'
import { bio } from '../../src/data/bio.js'

// The ten project ids, typed by hand (as in tests/lib/progress.test.js).
const ALL_IDS = [
  'clarity', 'civic', 'pullup', 'apt',
  'rooted', 'stress-test', 'stock-intraday', 'ugrep', 'world-cup', 'access-control',
]
const HOME_ENTRIES = ['projects/', 'about.txt', 'skills.txt', 'contact.txt', 'resume.pdf']
const COMMANDS = ['help', 'ls', 'cd', 'pwd', 'cat', 'open', 'whoami', 'clear']

const project = (id) => allProjects.find((p) => p.id === id)
const clarity = project('clarity')
const accessControl = project('access-control')
const ugrep = project('ugrep')

/* A whole word or id, not part of a longer one ("apt" is not in "aptitude"). */
const word = (w) => new RegExp(`(?<![\\w-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'i')
const GITHUB_URL = /https?:\/\/\S*github/i

const run = (input, cwd) => (cwd === undefined ? runCommand(input) : runCommand(input, cwd))
const matches = (text, part) => (part instanceof RegExp ? part.test(text) : text.includes(part))

/* Every way a row's result differs from what it wants, as readable strings. */
function problems([input, cwd, want]) {
  const got = run(input, cwd)
  const where = `${JSON.stringify(input)} in ${cwd ?? '(default)'}`
  if (got === null || typeof got !== 'object') return [`${where}: returned ${JSON.stringify(got)}`]
  if (typeof got.output !== 'string') return [`${where}: output is ${typeof got.output}`]

  const out = []
  const say = (msg) => out.push(`${where}: ${msg} (output ${JSON.stringify(got.output)})`)
  if ('output' in want && got.output !== want.output) say(`output is not ${JSON.stringify(want.output)}`)
  for (const part of want.has ?? []) if (!matches(got.output, part)) say(`missing ${part}`)
  for (const part of want.lacks ?? []) if (matches(got.output, part)) say(`should not contain ${part}`)
  if (want.nonEmpty && got.output.trim() === '') say('output is empty')
  if ('cwd' in want && got.cwd !== want.cwd) say(`cwd is ${got.cwd}, not ${want.cwd}`)
  if ('open' in want && JSON.stringify(got.open) !== JSON.stringify(want.open)) {
    say(`open is ${JSON.stringify(got.open)}, not ${JSON.stringify(want.open)}`)
  }
  if (want.clear && got.clear !== true) say('clear is not true')
  for (const key of want.absent ?? []) if (key in got) say(`has a "${key}" key`)
  if (want.only && JSON.stringify(Object.keys(got).sort()) !== JSON.stringify([...want.only].sort())) {
    say(`keys are ${Object.keys(got)}, not ${want.only}`)
  }
  if (want.same) {
    const [otherInput, otherCwd] = want.same
    if (JSON.stringify(got) !== JSON.stringify(run(otherInput, otherCwd))) {
      say(`differs from ${JSON.stringify(otherInput)} in ${otherCwd}`)
    }
  }
  return out
}

const allProblems = (rows) => rows.flatMap(problems)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('runCommand', () => {
  // Catches the folder names drifting from the prompt's, which the widget
  // shows as "~>" and "~/projects>".
  it('names the two folders ~ and ~/projects', () => {
    expect({ HOME, PROJECTS }).toEqual({ HOME: '~', PROJECTS: '~/projects' })
  })

  // Catches ordinary questions being swallowed as commands (and so never
  // reaching the assistant): a sentence that starts with a command word, a
  // question mark in the argument, too many arguments, an unknown command, or
  // blank input.
  it('returns null for anything that is not a command', () => {
    const NOT_COMMANDS = [
      '',
      '   ',
      'who is mina',
      'help me understand his projects',
      'help me',
      'pwd here',
      'whoami really',
      'clear everything',
      'open to relocating?',
      'cat videos?',
      'ls one two',
      'open the pod bay doors',
      'sudo ls',
      // Names every object inherits: must not be looked up on the prototype.
      'toString',
      'constructor',
      'hasOwnProperty',
    ]

    const swallowed = NOT_COMMANDS.map((input) => ({ input, got: run(input, HOME) }))
      .filter(({ got }) => got !== null)

    expect(swallowed).toEqual([])
  })

  // Catches a command missing from help, pwd printing the wrong path or
  // ignoring the folder (or the default folder not being HOME), whoami
  // returning a stray action, clear not asking the widget to clear, and the
  // command word being case-sensitive.
  it('help, pwd, whoami and clear', () => {
    const rows = [
      ['help', HOME, { has: COMMANDS.map(word), absent: ['cwd', 'open', 'clear'] }],
      ['HELP', HOME, { same: ['help', HOME] }],
      ['pwd', HOME, { output: '/home/mina', absent: ['cwd'] }],
      ['pwd', PROJECTS, { output: '/home/mina/projects', absent: ['cwd'] }],
      ['pwd', undefined, { output: '/home/mina' }],
      ['  PWD  ', PROJECTS, { output: '/home/mina/projects' }],
      ['whoami', HOME, { nonEmpty: true, only: ['output'] }],
      ['clear', HOME, { clear: true, absent: ['cwd', 'open'] }],
      ['Clear', PROJECTS, { clear: true }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches ls listing the wrong folder (projects at home, or the files in
  // ~/projects), a missing project, ls changing the folder, a path argument
  // or flag being misread, case sensitivity, and a silent answer for a folder
  // that does not exist.
  it('ls lists the current folder or the one named, ignores flags and never changes folder', () => {
    const rows = [
      ['ls', HOME, { has: HOME_ENTRIES, lacks: ALL_IDS.map(word), absent: ['cwd'] }],
      ['ls', PROJECTS, { has: ALL_IDS, lacks: ['about.txt', 'resume.pdf'], absent: ['cwd'] }],
      ['LS', HOME, { same: ['ls', HOME] }],
      ['ls -la', HOME, { same: ['ls', HOME] }],
      ['ls -la', PROJECTS, { same: ['ls', PROJECTS] }],
      ['ls projects', HOME, { same: ['ls', PROJECTS], absent: ['cwd'] }],
      ['ls ~/projects', HOME, { same: ['ls', PROJECTS], absent: ['cwd'] }],
      ['ls   Projects  ', HOME, { same: ['ls', PROJECTS] }],
      ['ls nope', HOME, { has: [/no such/i], absent: ['cwd'] }],
      ['ls about.txt', HOME, { output: 'about.txt', absent: ['cwd'] }],
      ['ls clarity', PROJECTS, { has: [word('clarity')], lacks: [/no such/i, word('civic')] }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches cd failing to move, moving into a file or a folder that does not
  // exist (or into ~/projects/projects), ".." and "~" not going home, a
  // trailing slash or odd spacing and case breaking the path, and a failed cd
  // still returning a folder.
  it('cd moves between ~ and ~/projects and refuses anything else without changing folder', () => {
    const rows = [
      ['cd projects', HOME, { cwd: PROJECTS, output: '' }],
      ['  Cd   Projects ', HOME, { cwd: PROJECTS }],
      ['cd projects/', HOME, { cwd: PROJECTS }],
      ['cd ..', PROJECTS, { cwd: HOME }],
      ['cd', PROJECTS, { cwd: HOME }],
      ['cd', HOME, { cwd: HOME }],
      ['cd ~', PROJECTS, { cwd: HOME }],
      ['cd ~', HOME, { cwd: HOME }],
      ['cd about.txt', HOME, { has: [/not a folder/i], absent: ['cwd'] }],
      ['cd nope', HOME, { has: [/no such folder/i], absent: ['cwd'] }],
      ['cd projects', PROJECTS, { has: [/no such folder/i], absent: ['cwd'] }],
      ['cd clarity', PROJECTS, { has: [/not a folder/i], absent: ['cwd'] }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches a path that starts with "~/" or "/" being read from the current
  // folder instead of from home (so "cd ~/projects" fails inside
  // ~/projects), "./" not being stripped, "." not meaning "here", ".." not
  // meaning home, and "projects/<id>" being found inside ~/projects (where
  // there is no projects folder). A bare file name is looked up in the
  // current folder only, as in a shell.
  it('paths: ~/ and / start from home, ./ and . mean here, .. means home, from either folder', () => {
    const rows = [
      ['cd ~/projects', PROJECTS, { cwd: PROJECTS }],
      ['cd /projects', PROJECTS, { cwd: PROJECTS }],
      ['cd /', PROJECTS, { cwd: HOME }],
      ['cd ..', HOME, { cwd: HOME }],
      ['cat ~/about.txt', PROJECTS, { same: ['cat about.txt', HOME] }],
      ['cat /about.txt', PROJECTS, { same: ['cat about.txt', HOME] }],
      ['cat ./about.txt', HOME, { same: ['cat about.txt', HOME] }],
      ['cat ./clarity', PROJECTS, { same: ['cat clarity', PROJECTS] }],
      ['cat ~/projects/clarity', PROJECTS, { same: ['cat clarity', PROJECTS] }],
      ['ls .', PROJECTS, { same: ['ls', PROJECTS] }],
      ['ls .', HOME, { same: ['ls', HOME] }],
      ['ls ..', PROJECTS, { same: ['ls', HOME] }],
      ['cat projects/clarity', PROJECTS, { has: [/no such file/i], lacks: [clarity.desc] }],
      ['cat about.txt', PROJECTS, { has: [/no such file/i], lacks: [paragraphs[0]] }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches a file printing the wrong data (or a typed-in copy that no
  // longer matches about.js, skills.js or bio.js), a project file missing its
  // title, description or demo video, a project found from the wrong folder,
  // a folder printed as a file, a bare cat returning null (which would send
  // "cat" to the assistant), cat resume.pdf leaking the file path or opening
  // it, and a private project printing a GitHub link.
  it('cat prints a file from the data, by name in the current folder or by path', () => {
    const rows = [
      ['cat about.txt', HOME, { has: [paragraphs[0]], absent: ['cwd', 'open'] }],
      ['CAT ABOUT.TXT', HOME, { same: ['cat about.txt', HOME] }],
      ['cat skills.txt', HOME, { has: ['Java', 'PostgreSQL'] }],
      ['cat contact.txt', HOME, { has: [bio.email, bio.linkedin, bio.github] }],
      ['cat clarity', PROJECTS, { has: [clarity.title, clarity.desc, clarity.video], absent: ['cwd', 'open'] }],
      // The stack and the pointer to the full write-up.
      ['cat clarity', PROJECTS, { has: [...clarity.tags, 'open clarity'] }],
      ['cat Clarity', PROJECTS, { same: ['cat clarity', PROJECTS] }],
      ['cat projects/clarity', HOME, { has: [clarity.title, clarity.desc, clarity.video] }],
      ['cat clarity', HOME, { has: [/no such file/i], lacks: [clarity.desc] }],
      ['cat projects', HOME, { has: [/is a folder/i] }],
      ['cat', HOME, { nonEmpty: true, absent: ['open'] }],
      ['cat resume.pdf', HOME, { lacks: [bio.resume], absent: ['open'] }],
      ['cat access-control', PROJECTS, { has: [accessControl.title], lacks: [GITHUB_URL] }],
      ['cat ugrep', PROJECTS, { has: [ugrep.title], lacks: [GITHUB_URL] }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches a project only opening from ~/projects, the resume opening a
  // typed-in path instead of bio.resume, a missing or non-openable target
  // still returning an `open` action, and a bare open returning null.
  it('open opens a project from any folder or the resume, and nothing else', () => {
    const rows = [
      ['open clarity', HOME, { open: { project: 'clarity' }, nonEmpty: true, absent: ['cwd'] }],
      ['open clarity', PROJECTS, { open: { project: 'clarity' }, nonEmpty: true }],
      ['Open Clarity', HOME, { open: { project: 'clarity' } }],
      ['open stress-test', HOME, { open: { project: 'stress-test' } }],
      ['open resume.pdf', HOME, { open: { url: bio.resume } }],
      ['open resume.pdf', PROJECTS, { open: { url: bio.resume } }],
      ['open ~/projects/clarity', HOME, { open: { project: 'clarity' } }],
      ['open nope', HOME, { has: [/not found/i], absent: ['open'] }],
      ['open about.txt', HOME, { has: [/\bcat\b/], absent: ['open'] }],
      ['open projects', HOME, { has: [/folder/i], lacks: [/not found/i], absent: ['open'] }],
      ['open', HOME, { nonEmpty: true, absent: ['open'] }],
    ]

    expect(allProblems(rows)).toEqual([])
  })

  // Catches a command quietly reaching the network.
  it('never fetches', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    for (const input of ['help', 'ls', 'cd projects', 'pwd', 'cat about.txt', 'open clarity', 'whoami', 'clear']) {
      run(input, HOME)
    }

    expect(fetchMock).not.toHaveBeenCalled()
  })
})

/* The { explored } option (used by the secret terminal): listing the projects
   folder becomes a checklist, one project per line in allProjects order.
   Expected strings are written out by hand. `explored` is given out of
   order on purpose, so a list that follows `explored` instead of the
   projects' own order fails. */
describe('runCommand with { explored }', () => {
  const EXPLORED = ['world-cup', 'clarity']
  const CHECKLIST = [
    '[x] clarity',
    '[ ] civic',
    '[ ] pullup',
    '[ ] apt',
    '[ ] rooted',
    '[ ] stress-test',
    '[ ] stock-intraday',
    '[ ] ugrep',
    '[x] world-cup',
    '[ ] access-control',
  ].join('\n')

  // Catches a missing or swapped mark, a project dropped from the list, the
  // list following the explored order, or only one of the three ways to list
  // the folder getting the checklist.
  it('lists the projects folder as a [x]/[ ] checklist, from inside it or by path', () => {
    const got = [
      runCommand('ls', PROJECTS, { explored: EXPLORED }),
      runCommand('ls projects', HOME, { explored: EXPLORED }),
      runCommand('ls ~/projects', HOME, { explored: EXPLORED }),
    ].map((result) => result?.output)

    expect(got).toEqual([CHECKLIST, CHECKLIST, CHECKLIST])
  })

  // Catches an empty list being read as "no option" (falling back to the
  // plain listing) instead of "nothing explored yet".
  it('marks every project [ ] when explored is an empty list', () => {
    const got = runCommand('ls', PROJECTS, { explored: [] })

    expect(got?.output).toBe(CHECKLIST.replaceAll('[x]', '[ ]'))
  })

  // Guards the chat: without the option, the listing stays the one-line
  // list it was, and the home folder never becomes a checklist.
  it('without the option the projects listing is unchanged, and the home listing ignores it', () => {
    expect(runCommand('ls', PROJECTS).output).toBe(
      'clarity  civic  pullup  apt  rooted  stress-test  stock-intraday  ugrep  world-cup  access-control'
    )
    expect(runCommand('ls', HOME, { explored: EXPLORED })).toEqual(runCommand('ls', HOME))
  })
})

describe('clues to the easter eggs', () => {
  // Catches a clue being dropped (nobody could guess the secret terminal
  // exists) or turned into the answer (it would stop being a secret).
  it('help says not every command is listed, and whoami says "no root access"; neither names sudo', () => {
    const help = runCommand('help', HOME).output
    const who = runCommand('whoami', HOME).output

    expect(help).toContain('Not every command is listed.')
    expect(who).toContain('no root access')
    expect(`${help}\n${who}`).not.toMatch(/sudo|vroom|1342/i)
  })
})

describe('COMMAND_NAMES', () => {
  // Catches a command missing from the exported list, or "sudo" (the secret
  // trigger) being made a normal command, which would stop it reaching the
  // easter-egg check.
  it('names the eight chat commands and not sudo, and sudo is still not a command', () => {
    expect([...(COMMAND_NAMES ?? [])].sort()).toEqual(['cat', 'cd', 'clear', 'help', 'ls', 'open', 'pwd', 'whoami'])
    expect(runCommand('sudo', HOME)).toBeNull()
  })
})
