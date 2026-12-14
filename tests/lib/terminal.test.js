// @vitest-environment node
// (No page is rendered here, so this file skips the slower browser-like setup.)
/* terminal.js — what the chat window and the secret terminal both do with a
   command's result: commandLines() builds the lines to show, carryOut()
   does what the command asked for beyond printing.

   `line` is the caller's message factory; the stand-in here just records
   who, text and the extras, so the lines can be compared whole.
   progress.openProject is replaced so this file needs no store or React,
   and window is a stand-in with only open(): carryOut's job is to hand the
   project to the store and the address to a new tab, and those two calls
   are what it does. The real store is driven end to end in
   SecretTerminal.test.jsx. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { carryOut, commandLines } from '../../src/lib/terminal.js'

const { openProject } = vi.hoisted(() => ({ openProject: vi.fn() }))
vi.mock('../../src/lib/progress.js', () => ({ openProject }))

const line = (who, text, extra) => ({ who, text, ...extra })

describe('commandLines', () => {
  // Catches "clear" echoing the command (it replaces the screen, so the
  // echo would be the only thing left) or saying nothing to a screen reader.
  it('for clear returns exactly one hidden "Screen cleared." line', () => {
    expect(commandLines('clear', { output: '', clear: true }, '~', line)).toEqual([
      { who: 'out', text: 'Screen cleared.', hidden: true },
    ])
  })

  // Catches the echo losing its folder, or the output going missing or
  // coming first.
  it('echoes the command with the folder as its prompt, then the output', () => {
    const lines = commandLines('whoami', { output: 'guest' }, '~/projects', line)

    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatchObject({ who: 'cmd', text: 'whoami', prompt: '~/projects' })
    expect(lines[0].root).toBeFalsy()
    expect(lines[1]).toEqual({ who: 'out', text: 'guest' })
  })

  // The chat's prompt ends in ">", the secret terminal's in "#".
  it('marks the echo root only when asked', () => {
    const [cmd] = commandLines('whoami', { output: 'root.' }, '~', line, { root: true })

    expect(cmd).toEqual({ who: 'cmd', text: 'whoami', prompt: '~', root: true })
  })

  // Catches a blank output line after every cd.
  it('adds no output line when the output is empty', () => {
    const lines = commandLines('nothing', { output: '' }, '~', line)

    expect(lines.map((l) => l.who)).toEqual(['cmd'])
  })

  // cd prints nothing and the prompt is aria-hidden. Catches a screen-reader
  // user getting no word of the new folder, or that word shown on screen.
  it('after a folder change, ends with a hidden "Now in <folder>" line', () => {
    const lines = commandLines('cd projects', { output: '', cwd: '~/projects' }, '~', line)

    expect(lines).toEqual([
      { who: 'cmd', text: 'cd projects', prompt: '~' },
      { who: 'out', text: 'Now in ~/projects', hidden: true },
    ])
  })

  it('with both output and a folder change, shows the output before the hidden folder line', () => {
    const lines = commandLines('cd ..', { output: 'ok', cwd: '~' }, '~/projects', line)

    expect(lines.map((l) => [l.who, l.text, Boolean(l.hidden)])).toEqual([
      ['cmd', 'cd ..', false],
      ['out', 'ok', false],
      ['out', 'Now in ~', true],
    ])
  })
})

describe('carryOut', () => {
  let open

  beforeEach(() => {
    openProject.mockReset()
    open = vi.fn()
    vi.stubGlobal('window', { open })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens a project through the progress store, and no tab', () => {
    carryOut({ output: 'Opening clarity...', open: { project: 'clarity' } })

    expect(openProject).toHaveBeenCalledTimes(1)
    expect(openProject).toHaveBeenCalledWith('clarity')
    expect(open).not.toHaveBeenCalled()
  })

  // Catches the resume replacing the site in the same tab, or a new tab
  // that keeps a handle on this page (window.opener).
  it("opens an address in a new tab with 'noopener', and no project", () => {
    carryOut({ output: 'Opening resume.pdf...', open: { url: '/files/resume.pdf' } })

    expect(open).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith('/files/resume.pdf', '_blank', 'noopener')
    expect(openProject).not.toHaveBeenCalled()
  })

  // Catches a crash reading result.open on an ordinary command.
  it('does nothing for a result with nothing to open', () => {
    carryOut({ output: 'hello' })
    carryOut({ output: '', cwd: '~/projects' })

    expect(openProject).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
  })
})
