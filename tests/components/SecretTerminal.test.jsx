/* SecretTerminal: the "MINA OS" terminal, a native <dialog> shown while the
   secrets store says terminalOpen. Driven through the real stores
   (lib/secrets.js, lib/progress.js) and the real command runner
   (lib/secretCommands.js); the profile is the fake one
   (tests/fixtures/profile.js), so "resume" must open its made-up path.

   jsdom has HTMLDialogElement but no showModal() or close(). The stand-ins
   (as in ProjectModal.test.jsx) toggle the `open` attribute the way a
   browser does, and close() fires the `close` event, which is also what a
   browser fires after Escape. jsdom's own stylesheet hides a dialog without
   `open`, so a closed dialog's contents are out of the accessibility tree.

   The store is module state: the terminal is closed and progress reset
   around every test. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SecretTerminal from '../../src/components/SecretTerminal.jsx'
import { closeTerminal, openTerminal, useSecrets } from '../../src/lib/secrets.js'
import { openProject, resetProgress, useProgress } from '../../src/lib/progress.js'
import { axeViolations } from '../helpers/axe.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))

const TITLE = 'SECRET MODE UNLOCKED'
const FAKE_RESUME = '/files/test-resume.pdf'

const showTerminal = () => act(() => openTerminal())
const dialog = () => screen.getByRole('dialog', { name: TITLE })
const input = () => screen.getByRole('textbox', { name: 'Terminal command' })
const log = () => within(dialog()).getByRole('log')

/* Types a command into the terminal and presses Enter. */
const run = (user, line) => user.type(input(), `${line}{Enter}`)

/* The log as a sighted visitor sees it: no visually-hidden or aria-hidden text. */
function visibleText(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let text = ''
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement.closest('.visually-hidden, [aria-hidden="true"]')) text += node.textContent
  }
  return text
}

beforeEach(() => {
  localStorage.clear()
  act(() => resetProgress())
  HTMLDialogElement.prototype.showModal = vi.fn(function () {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function () {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  })
})
afterEach(() => {
  act(() => closeTerminal())
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
  vi.restoreAllMocks()
})

describe('SecretTerminal', () => {
  // Catches the terminal popping open on page load, or its heading and input
  // being reachable by a screen reader while it is closed.
  it('exposes nothing while closed', () => {
    render(<SecretTerminal />)

    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Terminal command' })).toBeNull()
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled()
  })

  // Catches a dialog with no name, a missing way out, and the input not
  // being named.
  it('opens as a modal dialog named by its "SECRET MODE UNLOCKED" heading, with an exit button and a named command box', () => {
    render(<SecretTerminal />)

    showTerminal()

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1)
    expect(within(dialog()).getByRole('heading', { name: TITLE })).toBeTruthy()
    expect(within(dialog()).getByRole('button', { name: 'Exit to normal site' })).toBeTruthy()
    expect(within(dialog()).getByRole('textbox', { name: 'Terminal command' })).toBeTruthy()
  })

  // Catches a phone keyboard "correcting" typed commands ("ls" to "is").
  it('turns autocorrect off in the command box', () => {
    render(<SecretTerminal />)

    showTerminal()

    expect(input().getAttribute('autocorrect')).toBe('off')
  })

  // showModal() focuses the first focusable thing, which would be the Exit
  // button. Catches the input not taking focus, so a keyboard visitor has to
  // Tab before typing, and Enter not running the command.
  it('focuses the command box when it opens, so a keyboard visitor can type and press Enter straight away', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)

    showTerminal()
    expect(document.activeElement).toBe(input())
    await user.keyboard('nonsense{Enter}')

    expect(log().textContent).toContain("command not found: nonsense. try 'help'")
  })

  // Catches the block-letter banner being read out letter by letter, and
  // the visitor not being told how to get help or leave.
  it('shows the MINA OS banner hidden from screen readers, and intro text that mentions help and exit', () => {
    render(<SecretTerminal />)
    showTerminal()

    const banner = dialog().querySelector('pre[aria-hidden="true"]')
    expect(banner).not.toBeNull()
    expect(banner.textContent.trim()).not.toBe('')

    // Text outside the heading, the buttons and the banner.
    const walker = document.createTreeWalker(dialog(), NodeFilter.SHOW_TEXT)
    let intro = ''
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.parentElement.closest('button, h1, h2, h3, h4, h5, h6, pre, [aria-hidden="true"]')) {
        intro += ` ${node.textContent}`
      }
    }
    expect(intro).toMatch(/\bhelp\b/i)
    expect(intro).toMatch(/\bexit\b/i)
  })

  // Catches the letter template leaking through (rows of "X" and "."), or
  // the banner losing or gaining rows.
  it('draws the banner as five rows of solid blocks (U+2588) and spaces only', () => {
    render(<SecretTerminal />)
    showTerminal()

    const rows = dialog().querySelector('pre[aria-hidden="true"]').textContent.split('\n')

    expect(rows).toHaveLength(5)
    expect(rows.filter((row) => !/^[█ ]+$/.test(row) || !row.includes('█'))).toEqual([])
  })

  // Catches the typed line not being echoed (or landing after its output),
  // the input keeping the old command, and output going outside the log.
  it('echoes a submitted command in the log with its output below it, and empties the input', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()

    await run(user, 'nonsense')

    const text = log().textContent
    expect(text).toContain("command not found: nonsense. try 'help'")
    // The first "nonsense" is the echoed line, before the output that repeats it.
    expect(text.indexOf('nonsense')).toBeLessThan(text.indexOf('command not found'))
    expect(input().value).toBe('')
  })

  // Catches the terminal not keeping the folder cd returns.
  it('remembers the folder between commands: cd projects, then pwd prints /home/mina/projects', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()

    await run(user, 'cd projects')
    await run(user, 'pwd')

    expect(log().textContent).toContain('/home/mina/projects')
  })

  // A root shell's prompt ends in "#"; the chat's ends in ">". Catches the
  // echoed lines using the chat's prompt, or not showing the folder each
  // command was typed in.
  it('echoes each command after a root prompt: "~#" at home, "~/projects#" after cd projects', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    const promptOf = (command) => within(log()).getByText(command).closest('p').querySelector('[aria-hidden="true"]')

    await run(user, 'whoami')
    await run(user, 'cd projects')
    await run(user, 'pwd')

    expect(promptOf('whoami').textContent).toBe('~#')
    expect(promptOf('pwd').textContent).toBe('~/projects#')
  })

  // Catches the prompt beside the typing box not following cd, or using ">".
  it('the prompt beside the command box shows the current folder and "#"', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    const prompt = () => input().closest('form').querySelector('[aria-hidden="true"]')
    expect(prompt().textContent).toBe('~#')

    await run(user, 'cd projects')

    expect(prompt().textContent).toBe('~/projects#')
  })

  // cd prints nothing. Catches a screen-reader user getting no word of where
  // they are now (the prompt itself is aria-hidden).
  it('cd adds a hidden "Now in ~/projects" line to the log for screen readers', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()

    await run(user, 'cd projects')

    expect(within(log()).getByText('Now in ~/projects').closest('.visually-hidden')).not.toBeNull()
  })

  // Catches an empty prompt line being echoed for every stray Enter.
  it('Enter on an empty or blank command box adds nothing to the log', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()

    await run(user, '   ')

    expect(log().textContent).toBe('')
  })

  // A mouse visitor whose focus has moved (here to the Exit button) clicks
  // the screen to carry on typing. Catches that click doing nothing.
  it('a click on the terminal screen puts focus back in the command box', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    act(() => screen.getByRole('button', { name: 'Exit to normal site' }).focus())

    await user.click(log())

    expect(document.activeElement).toBe(input())
  })

  // A visitor selecting output to copy clicks (and releases) on the screen.
  // Catches that click stealing focus into the input, which wipes the
  // selection before it can be copied.
  it('a click on the screen leaves focus where it is while text is selected', () => {
    vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'abc' })
    render(<SecretTerminal />)
    showTerminal()
    const exit = screen.getByRole('button', { name: 'Exit to normal site' })
    act(() => exit.focus())

    fireEvent.click(log())

    expect(document.activeElement).toBe(exit)
  })

  // Catches the checklist being read once (when the terminal opened) rather
  // than from the live progress store.
  it('ls projects marks projects from the progress store, live', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    await run(user, 'ls projects')
    expect(log().textContent).toContain('[ ] clarity')

    act(() => openProject('clarity'))
    await run(user, 'ls projects')

    const text = log().textContent
    const latest = text.slice(text.lastIndexOf('ls projects'))
    expect(latest).toContain('[x] clarity')
    expect(latest).toContain('[ ] civic')
  })

  // Catches open printing "Opening..." without opening the project window or
  // counting it on the scoreboard.
  it('open <id> opens that project and counts it as explored', async () => {
    const user = userEvent.setup()
    const progress = renderHook(() => useProgress())
    render(<SecretTerminal />)
    showTerminal()

    await run(user, 'open civic')

    expect(progress.result.current.openId).toBe('civic')
    expect(progress.result.current.explored).toEqual(['civic'])
  })

  // Catches a typed-in resume path (the fake profile's is expected), the same
  // tab being used, or a new tab that keeps a handle on this page.
  it("resume opens the profile's resume in a new tab with noopener", async () => {
    const user = userEvent.setup()
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<SecretTerminal />)
    showTerminal()

    await run(user, 'resume')

    expect(windowOpen).toHaveBeenCalledTimes(1)
    expect(windowOpen).toHaveBeenCalledWith(FAKE_RESUME, '_blank', expect.stringContaining('noopener'))
  })

  // Catches clear leaving lines on screen, or leaving a screen reader with
  // no word that anything happened.
  it('clear empties the visible log and leaves a hidden "Screen cleared." line for screen readers', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    await run(user, 'whoami')

    await run(user, 'clear')

    expect(visibleText(log()).trim()).toBe('')
    expect(within(log()).getByText('Screen cleared.').closest('.visually-hidden')).not.toBeNull()
  })

  // Catches one of the three ways out leaving the store saying "open" (the
  // terminal would reappear on the next render, or block the page).
  it.each([
    ['typing exit', (user) => run(user, 'exit')],
    ['the Exit to normal site button', (user) => user.click(screen.getByRole('button', { name: 'Exit to normal site' }))],
    ['the dialog closing on its own (Escape)', () => act(() => dialog().close())],
  ])('%s closes the terminal', async (_, leave) => {
    const user = userEvent.setup()
    const secrets = renderHook(() => useSecrets())
    const { container } = render(<SecretTerminal />)
    showTerminal()

    await leave(user)

    expect(secrets.result.current.terminalOpen).toBe(false)
    expect(container.querySelector('dialog')?.hasAttribute('open') ?? false).toBe(false)
    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull()
  })

  // Catches the old session's lines coming back on the next visit.
  it('starts with a fresh log every time it reopens', async () => {
    const user = userEvent.setup()
    render(<SecretTerminal />)
    showTerminal()
    await run(user, 'nonsense')
    await user.click(screen.getByRole('button', { name: 'Exit to normal site' }))

    showTerminal()

    expect(log().textContent).not.toContain('nonsense')
    expect(log().textContent).not.toContain('command not found')
  })

  // The one axe check for this component, with a command and its output in
  // the log: catches an unnamed dialog or input, invalid ARIA on the log,
  // and a banner that is not hidden properly.
  it('has no axe violations while open', async () => {
    const user = userEvent.setup()
    const { container } = render(<SecretTerminal />)
    showTerminal()
    await run(user, 'help')

    expect(await axeViolations(container)).toEqual([])
  })
})
