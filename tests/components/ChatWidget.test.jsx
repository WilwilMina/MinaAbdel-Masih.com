/* ASK_MINA.EXE, the terminal-style chat window.

   The four FAQ questions (real data/faq.js) are always on screen and answer
   from the data after a short pause, with no network. Typed questions go
   through lib/assistant.js, which is mocked here, so nothing reaches
   /api/chat or Gemini. When it fails, the window quietly answers from
   lib/localAnswers.js (real) instead of showing an error, and does not ask
   Gemini again for a minute. The profile is the fake one
   (tests/fixtures/profile.js), so the fallback's email is person@test.example.

   While closed the widget renders only its launcher. Whether it is open lives
   in the chat-UI store (src/lib/chatUi.js); most tests open it with
   openChat(). The store is module state, so it is closed after every test.

   The pause before an answer is an implementation detail: tests advance the
   fake clock by 2000 ms rather than pinning it.

   Terminal commands (lib/commands.js, real) are answered at once, in the
   log, and never reach the assistant. openProject (lib/progress.js) is a
   spy, the rest of that module stays real; window.open is stubbed per test.
   The current folder is read from the `.chat-prompt` element rather than the
   whole window, because echoed command lines in the log may also show a
   prompt. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatWidget from '../../src/components/ChatWidget.jsx'
import { closeChat, openChat } from '../../src/lib/chatUi.js'
import { askAssistant } from '../../src/lib/assistant.js'
import { openProject } from '../../src/lib/progress.js'
import { answers, questions } from '../../src/data/faq.js'
import { MAX_MESSAGE_CHARS } from '../../src/data/chatLimits.js'
import { axeViolations } from '../helpers/axe.js'
import { stubMatchMedia } from '../helpers/matchMedia.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/lib/assistant.js', () => ({ askAssistant: vi.fn() }))
vi.mock('../../src/lib/progress.js', async (importOriginal) => ({
  ...(await importOriginal()),
  openProject: vi.fn(),
}))

const FAKE_EMAIL = 'person@test.example'
const FAKE_RESUME = '/files/test-resume.pdf'

const showChat = () => act(() => openChat())
const dialog = () => screen.getByRole('dialog', { name: "Mina's assistant" })
const log = () => screen.getByRole('log')
const input = () => screen.getByLabelText('Ask a question about Mina')
const faqButton = (q) => screen.getByRole('button', { name: q.text })
const faqButtons = () => questions.map(faqButton)

/* Lines in the log with exactly this text, ignoring any button. */
const inLog = (text) =>
  within(log())
    .queryAllByText(text)
    .filter((el) => !el.closest('button'))

/* Advance past any answer pause and let pending promises settle. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(2000))

/* Types a line into the chat prompt and presses Enter. */
const enter = (user, line) => user.type(input(), `${line}{Enter}`)

/* The prompt before the input, which shows the current folder. */
const prompt = () => dialog().querySelector('.chat-prompt')

/* The log line (<p>) holding exactly this text. */
const lineOf = (text) => inLog(text)[0]?.closest('p')

/* What a screen reader reads for an element: its text minus any
   aria-hidden subtree. */
function spokenText(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let text = ''
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement.closest('[aria-hidden="true"]')) text += node.textContent
  }
  return text
}

/* Text nodes in the dialog that a sighted screen-reader user meets outside
   the log: not inside the log, an aria-hidden subtree or visually-hidden
   text. */
function visibleTextOutsideLog() {
  const walker = document.createTreeWalker(dialog(), NodeFilter.SHOW_TEXT)
  const texts = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    if (log().contains(el) || el.closest('[aria-hidden="true"]') || el.closest('.visually-hidden')) continue
    texts.push(node.textContent)
  }
  return texts
}

/* Fake clock that still moves with real time, so user-event and Testing
   Library's own waits do not hang. */
function setUpUser() {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

afterEach(() => {
  act(() => closeChat())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  askAssistant.mockReset()
  openProject.mockReset()
  vi.restoreAllMocks()
})

describe('ChatWidget', () => {
  // Catches the old header, emoji or Font Awesome icons coming back, the
  // "Ask other questions" mode returning, the input or the Gemini notice
  // going missing, or a log that does not announce politely.
  it('opens as ASK_MINA.EXE with an intro line, the four FAQ questions, the question box and the Gemini note, and no emoji or icon glyphs', () => {
    render(<ChatWidget />)
    showChat()

    const text = dialog().textContent
    expect(text).toContain('ASK_MINA.EXE')
    expect(text).toContain('Gemini')
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(dialog().querySelectorAll('i')).toHaveLength(0)

    expect(log().getAttribute('aria-live')).toBe('polite')
    expect(log().textContent.trim()).not.toBe('')
    expect(faqButtons()).toHaveLength(4)
    expect(input().maxLength).toBe(MAX_MESSAGE_CHARS)
    expect(screen.queryByRole('button', { name: /ask other questions/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /back to common questions/i })).toBeNull()
  })

  it('disables Send message while the input is empty or only whitespace, and Enter on whitespace sends nothing', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    const send = screen.getByRole('button', { name: 'Send message' })
    const before = log().textContent

    expect(send.disabled).toBe(true)
    await user.type(input(), '   ')
    expect(send.disabled).toBe(true)
    await user.keyboard('{Enter}')
    expect(log().textContent).toBe(before)
    expect(askAssistant).not.toHaveBeenCalled()
    await user.type(input(), 'Hi')
    expect(send.disabled).toBe(false)
  })

  // Catches the answer appearing before the pause, an answer not taken from
  // faq.js, a FAQ click that spends Gemini quota, or the buttons and input
  // disappearing once a conversation starts.
  it('a FAQ question shows as the visitor line, then the typing state, then exactly its FAQ answer, without calling the assistant', async () => {
    vi.useFakeTimers()
    render(<ChatWidget />)
    showChat()
    const q = questions[0]

    fireEvent.click(faqButton(q))
    expect(inLog(q.text)).toHaveLength(1)
    expect(screen.getByText('Assistant is typing')).toBeTruthy()
    expect(inLog(answers[q.key])).toHaveLength(0)

    await settle()
    expect(inLog(answers[q.key])).toHaveLength(1)
    expect(screen.queryByText('Assistant is typing')).toBeNull()
    expect(askAssistant).not.toHaveBeenCalled()
    expect(faqButtons()).toHaveLength(4)
    expect(input()).toBeTruthy()
  })

  // The YOU> / MINA> tags are aria-hidden. Catches the hidden spoken names
  // going missing, so a screen reader hears the lines with no speaker.
  it('every line in the log starts with a spoken speaker name: "You:" for the visitor, "Mina\'s assistant:" for replies', async () => {
    vi.useFakeTimers()
    render(<ChatWidget />)
    showChat()
    const q = questions[0]

    fireEvent.click(faqButton(q))
    await settle()

    expect(log().textContent).toContain(`You: ${q.text}`)
    expect(log().textContent).toContain(`Mina's assistant: ${answers[q.key]}`)
  })

  // Catches the conversation moving into ChatWindow (which unmounts on
  // close), so minimizing the chat would wipe it.
  it('keeps the conversation when the chat is closed and reopened', async () => {
    vi.useFakeTimers()
    render(<ChatWidget />)
    showChat()
    const q = questions[0]
    fireEvent.click(faqButton(q))
    await settle()

    act(() => closeChat())
    showChat()

    expect(inLog(q.text)).toHaveLength(1)
    expect(inLog(answers[q.key])).toHaveLength(1)
  })

  // aria-disabled, never `disabled`: Chromium drops focus to <body> when the
  // focused button becomes disabled. Catches that, and a second question
  // slipping in while the first is still being answered.
  it('while a FAQ answer is pending the buttons are aria-disabled, keep focus and ignore clicks', async () => {
    const user = setUpUser()
    render(<ChatWidget />)
    showChat()
    const [first, second] = questions

    await user.click(faqButton(first))
    expect(document.activeElement).toBe(faqButton(first))
    expect(
      faqButtons().map((b) => ({ aria: b.getAttribute('aria-disabled'), disabled: b.hasAttribute('disabled') }))
    ).toEqual(questions.map(() => ({ aria: 'true', disabled: false })))

    await user.click(faqButton(second))
    await settle()

    expect(inLog(second.text)).toHaveLength(0)
    expect(inLog(answers[second.key])).toHaveLength(0)
    expect(inLog(answers[first.key])).toHaveLength(1)
    expect(faqButtons().every((b) => b.getAttribute('aria-disabled') !== 'true')).toBe(true)
    // The last button clicked still has focus once the answer lands (it was
    // not re-mounted or disabled out from under the keyboard).
    expect(document.activeElement).toBe(faqButton(second))
  })

  // Catches assistant text leaking into the history (a visitor could then
  // put words in the model's mouth), chosen FAQ questions being left out,
  // the question not being trimmed, the input not clearing, or the reply not
  // being shown.
  it("a typed question clears the input and is sent trimmed with every earlier visitor line, chosen or typed, then the reply is shown", async () => {
    const user = setUpUser()
    askAssistant.mockResolvedValueOnce('Reply one.').mockResolvedValueOnce('Reply two.')
    render(<ChatWidget />)
    showChat()

    await user.click(faqButton(questions[0]))
    await settle()
    await user.type(input(), '  First?  {Enter}')
    expect(input().value).toBe('')
    expect(inLog('First?')).toHaveLength(1)
    await settle()
    await user.type(input(), 'Second?{Enter}')
    await settle()

    expect(askAssistant.mock.calls).toEqual([
      ['First?', [questions[0].text]],
      ['Second?', [questions[0].text, 'First?']],
    ])
    expect(inLog('Reply one.')).toHaveLength(1)
    expect(inLog('Reply two.')).toHaveLength(1)
  })

  // readOnly, not disabled: a disabled input drops focus to <body>.
  it('the input stays focused and read-only while waiting, ignores a second submit, and is editable after the reply', async () => {
    const user = setUpUser()
    const pending = []
    askAssistant.mockImplementation(() => new Promise((resolve) => pending.push(resolve)))
    render(<ChatWidget />)
    showChat()

    await user.type(input(), 'First?{Enter}')
    expect({ readOnly: input().readOnly, disabled: input().disabled, focused: document.activeElement === input() })
      .toEqual({ readOnly: true, disabled: false, focused: true })

    fireEvent.change(input(), { target: { value: 'Again?' } })
    fireEvent.submit(input().closest('form'))
    expect(askAssistant).toHaveBeenCalledTimes(1)

    await act(async () => pending[0]('Reply one.'))
    await settle()
    expect(inLog('Reply one.')).toHaveLength(1)
    expect({ readOnly: input().readOnly, focused: document.activeElement === input() })
      .toEqual({ readOnly: false, focused: true })
  })

  // The main change of this phase. Catches the server's message, or any
  // "unavailable" wording, reaching the visitor, the local answer not being
  // used, and focus leaving the input.
  it('when the assistant fails, answers from local data with no error text and keeps focus in the input', async () => {
    const user = setUpUser()
    askAssistant.mockRejectedValueOnce(new Error('Too many messages — give it a minute.'))
    render(<ChatWidget />)
    showChat()

    await user.type(input(), 'Who is Mina?{Enter}')
    await settle()

    expect(inLog(answers.who)).toHaveLength(1)
    expect(dialog().textContent).not.toContain('Too many messages')
    expect(dialog().textContent).not.toMatch(/unavailable/i)
    expect(document.activeElement).toBe(input())
  })

  // Catches a dead end for questions the local data cannot answer, and the
  // widget retrying Gemini (and its quota) on every message after a failure.
  it('after one failure, an unmatched question gets the email-and-questions fallback and the next question does not call the assistant', async () => {
    const user = setUpUser()
    askAssistant.mockRejectedValue(new Error('The assistant is unavailable right now.'))
    render(<ChatWidget />)
    showChat()

    const before = log().textContent
    await user.type(input(), 'zzzz qqqq{Enter}')
    await settle()
    const added = log().textContent.slice(before.length)
    expect(added).toContain(FAKE_EMAIL)
    expect(added).toMatch(/question/i)

    await user.type(input(), 'Who is Mina?{Enter}')
    await settle()
    expect(inLog(answers.who)).toHaveLength(1)
    expect(askAssistant).toHaveBeenCalledTimes(1)
  })

  // Catches the widget never trying Gemini again after one failure (a single
  // blip would leave the visitor on local answers for the whole visit), and
  // a window much shorter than a minute. Fake clock: the failure lands at
  // about 0 s; the next question goes at about 52 s (still local), the last
  // at about 64 s (Gemini again).
  it('after a failure, typed questions stay local for a minute, then the assistant is tried again', async () => {
    const user = setUpUser()
    askAssistant
      .mockRejectedValueOnce(new Error('The assistant is unavailable right now.'))
      .mockResolvedValue('Back online.')
    render(<ChatWidget />)
    showChat()
    await user.type(input(), 'Who is Mina?{Enter}')
    await settle()

    await act(() => vi.advanceTimersByTimeAsync(50_000))
    await user.type(input(), 'What is his GPA?{Enter}')
    await settle()
    expect(askAssistant).toHaveBeenCalledTimes(1)

    await act(() => vi.advanceTimersByTimeAsync(10_000))
    await user.type(input(), 'Still there?{Enter}')
    await settle()
    expect(askAssistant).toHaveBeenCalledTimes(2)
    expect(inLog('Back online.')).toHaveLength(1)
  })

  // Catches the launcher going missing or doubling up, a name that drops the
  // visible text, a Font Awesome icon or a stale aria-expanded coming back,
  // the launcher staying rendered over the open window, and focus dropping
  // to <body> on close. The launcher is re-queried after each close because
  // it is unmounted while the chat is open.
  it('R15: closed, only the ASK_MINA.EXE launcher renders; focus moves into the dialog on open and back to the launcher on Escape or Minimize', async () => {
    const user = userEvent.setup()
    const { container } = render(<ChatWidget />)
    const launcher = () => screen.getByRole('button', { name: /ASK_MINA\.EXE.*open chat/i })

    expect(container.children).toHaveLength(1)
    expect(container.firstElementChild).toBe(launcher())
    expect({
      id: launcher().id,
      hasExpanded: launcher().hasAttribute('aria-expanded'),
      svgs: [...launcher().querySelectorAll('svg')].map((s) => s.getAttribute('aria-hidden')),
      icons: launcher().querySelectorAll('i').length,
    }).toEqual({ id: 'chat-launcher', hasExpanded: false, svgs: ['true'], icons: 0 })

    await user.click(launcher())
    expect(screen.queryByRole('button', { name: /open chat/i })).toBeNull()
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(launcher())

    await user.click(launcher())
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Minimize chat' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(launcher())
  })

  // The one axe check for this component: catches an unnamed dialog or
  // control, invalid ARIA on the log, or a broken role structure, including
  // in the markup a command and its output add to the log.
  it('has no axe violations when open, with a command and its output in the log', async () => {
    const user = userEvent.setup()
    const { container } = render(<ChatWidget />)
    showChat()
    await enter(user, 'ls')
    expect(log().textContent).toContain('about.txt')

    expect(await axeViolations(container)).toEqual([])
  })
})

describe('ChatWidget terminal commands', () => {
  // Catches a command being sent to Gemini (spending quota on "ls"), its
  // answer waiting behind the reply pause or the typing state, the typed line
  // not being echoed, or the output landing before the line that asked.
  it('a typed command shows the line and its output in the log at once, with no typing state, and never calls the assistant', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()

    await enter(user, 'ls -la')

    const text = log().textContent
    expect(text).toContain('ls -la')
    expect(text).toContain('about.txt')
    expect(text.indexOf('ls -la')).toBeLessThan(text.indexOf('about.txt'))
    expect(input().value).toBe('')
    expect(screen.queryByText('Assistant is typing')).toBeNull()
    expect(askAssistant).not.toHaveBeenCalled()
  })

  // Catches the prompt not following cd, the session not passing the
  // current folder to the next command (ls would list ~ again), and cd ..
  // not coming back.
  it('the prompt shows the current folder, and commands run in it: ~> then ~/projects> after cd projects, back to ~> after cd ..', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    expect(prompt()?.textContent).toContain('~>')
    expect(prompt()?.textContent).not.toContain('projects')

    await enter(user, 'cd projects')
    expect(prompt()?.textContent).toContain('~/projects>')

    await enter(user, 'ls')
    expect(log().textContent).toContain('stress-test')

    await enter(user, 'cd ..')
    expect(prompt()?.textContent).toContain('~>')
    expect(prompt()?.textContent).not.toContain('projects')
  })

  // Catches clear leaving the intro or earlier lines behind, taking the
  // quick questions or the input with it, or leaving the session unable to
  // run the next command.
  it('clear empties the log and leaves the quick questions and a working input', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    const intro = log().textContent.trim()
    await enter(user, 'pwd')
    expect(log().textContent).toContain('/home/mina')

    await enter(user, 'clear')

    const text = log().textContent
    expect(text).not.toContain(intro)
    expect(text).not.toContain('pwd')
    expect(text).not.toContain('/home/mina')
    expect(faqButtons()).toHaveLength(4)
    await enter(user, 'pwd')
    expect(log().textContent).toContain('/home/mina')
  })

  // Catches "open clarity" not opening the project window (or opening the
  // wrong one), and it being sent to the assistant instead.
  it('open clarity opens the Clarity project window without calling the assistant', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()

    await enter(user, 'open clarity')

    expect(openProject.mock.calls).toEqual([['clarity']])
    expect(askAssistant).not.toHaveBeenCalled()
  })

  // Catches the resume opening a typed-in path instead of bio.resume (the
  // fake profile's path is used here), opening in the same tab, or a new tab
  // that keeps a handle on this page (no noopener).
  it("open resume.pdf opens the profile's resume in a new tab with noopener, without calling the assistant", async () => {
    const user = userEvent.setup()
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<ChatWidget />)
    showChat()

    await enter(user, 'open resume.pdf')

    expect(windowOpen).toHaveBeenCalledTimes(1)
    expect(windowOpen).toHaveBeenCalledWith(FAKE_RESUME, '_blank', expect.stringContaining('noopener'))
    expect(openProject).not.toHaveBeenCalled()
    expect(askAssistant).not.toHaveBeenCalled()
  })

  // Catches commands leaking into the history sent to Gemini: the model
  // would see "ls" and "cd projects" as things the visitor asked.
  it('commands are left out of the history: a question after ls and cd projects is sent with no earlier lines', async () => {
    const user = setUpUser()
    askAssistant.mockResolvedValue('Reply.')
    render(<ChatWidget />)
    showChat()

    await enter(user, 'ls')
    await enter(user, 'cd projects')
    await enter(user, 'What has he shipped?')
    await settle()

    expect(askAssistant.mock.calls).toEqual([['What has he shipped?', []]])
  })

  // Catches the widget treating any line that starts with a command word as
  // a command, so a real question would get a help screen instead of an
  // answer.
  it('a question that only starts with a command word still goes to the assistant', async () => {
    const user = setUpUser()
    askAssistant.mockResolvedValue('Reply.')
    render(<ChatWidget />)
    showChat()

    await enter(user, 'help me understand his projects')
    await settle()

    expect(askAssistant.mock.calls).toEqual([['help me understand his projects', []]])
  })

  // Catches the echoed prompt showing the folder the visitor is in now (or
  // always ~) instead of the folder each command was typed in.
  it('each echoed command shows the folder it was typed in: "cd projects" after ~>, then "ls" after ~/projects>', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()

    await enter(user, 'cd projects')
    await enter(user, 'ls')

    expect(lineOf('cd projects')?.textContent).toContain('~>')
    expect(lineOf('cd projects')?.textContent).not.toContain('~/projects>')
    expect(lineOf('ls')?.textContent).toContain('~/projects>')
  })

  // The folder prompt is aria-hidden. Catches a command line read out with
  // no speaker, or with its prompt; and command output being announced as
  // if the visitor or the assistant had said it.
  it('a screen reader hears a command as "You: pwd" and its output with no speaker name', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()

    await enter(user, 'pwd')

    expect(spokenText(lineOf('pwd'))).toBe('You: pwd')
    expect(spokenText(lineOf('/home/mina'))).toBe('/home/mina')
  })

  // cd prints nothing on screen, so a screen-reader user would never learn
  // where they went. Catches an empty visible output line under every cd (a
  // blank gap), and the spoken-only "Now in ..." line going missing or
  // becoming visible.
  it('cd shows only its own line, and tells screen readers the new folder in a hidden line', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    const before = log().children.length

    await enter(user, 'cd projects')

    const added = [...log().children].slice(before)
    expect(added.map((el) => [el.textContent, el.classList.contains('visually-hidden')])).toEqual([
      ['~>You: cd projects', false],
      ['Now in ~/projects', true],
    ])
  })

  // Both the window and the session refuse input while waiting; this pins
  // the result. Catches a command (here cd, which would also move the
  // prompt) running while a reply is still on its way.
  it('a command typed while a reply is pending does not run', async () => {
    const user = setUpUser()
    const pending = []
    askAssistant.mockImplementation(() => new Promise((resolve) => pending.push(resolve)))
    render(<ChatWidget />)
    showChat()
    await enter(user, 'First?')

    fireEvent.change(input(), { target: { value: 'cd projects' } })
    fireEvent.submit(input().closest('form'))

    expect(inLog('cd projects')).toHaveLength(0)
    expect(prompt()?.textContent).not.toContain('projects')
    await act(async () => pending[0]('Reply one.'))
    await settle()
  })

  // Catches clear hiding earlier questions while still sending them to
  // Gemini as history, or keeping the visitor's lines on screen.
  it('after clear, earlier questions are gone from the log and a new question is sent with no history', async () => {
    const user = setUpUser()
    askAssistant.mockResolvedValue('Reply.')
    render(<ChatWidget />)
    showChat()
    await user.click(faqButton(questions[0]))
    await settle()

    await enter(user, 'clear')
    expect(inLog(questions[0].text)).toHaveLength(0)
    await enter(user, 'Anything new?')
    await settle()

    expect(askAssistant.mock.calls).toEqual([['Anything new?', []]])
  })

  // Catches the folder living in ChatWindow (which unmounts on close), so
  // minimizing the chat would drop the visitor back to ~.
  it('the current folder survives closing and reopening the chat', async () => {
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    await enter(user, 'cd projects')

    act(() => closeChat())
    showChat()

    expect(prompt()?.textContent).toContain('~/projects>')
  })

  // Catches the commands being undiscoverable: nothing on screen says to
  // type help, or the hint is hidden from screen readers or lives only in
  // the log (where clear would remove it).
  it('shows a hint mentioning help outside the log, readable by screen readers', () => {
    render(<ChatWidget />)
    showChat()

    expect(visibleTextOutsideLog().join(' ')).toMatch(/\bhelp\b/i)
  })
})

/* The chat's easter eggs: "sudo" opens the secret terminal, "1342" or
   "vroom" sends the Civic driving by. Both are spotted in the browser and
   never reach the assistant or the network (fetch is stubbed only to prove
   that).

   The secrets store (lib/secrets.js) is module state with no reset, so each
   test imports the widget, the chat-UI store and the secrets store afresh
   (vi.resetModules). The mocked modules above (assistant, progress, bio)
   stay the same objects across the reset, so `askAssistant` here is the
   one the fresh widget calls. */
describe('ChatWidget easter eggs', () => {
  let FreshWidget
  let chatUi
  let secrets

  beforeEach(async () => {
    // "Found a secret" is saved; a fresh store would read the last test's.
    localStorage.clear()
    vi.resetModules()
    vi.stubGlobal('fetch', vi.fn())
    ;[{ default: FreshWidget }, chatUi, secrets] = await Promise.all([
      import('../../src/components/ChatWidget.jsx'),
      import('../../src/lib/chatUi.js'),
      import('../../src/lib/secrets.js'),
    ])
  })
  afterEach(() => {
    act(() => chatUi?.closeChat())
  })

  /* Renders the fresh widget, opens it and watches the secrets store. */
  function openFresh() {
    const state = renderHook(() => secrets.useSecrets()).result
    render(<FreshWidget />)
    act(() => chatUi.openChat())
    return state
  }

  // Catches sudo being sent to Gemini (or answered with the "not a command"
  // path), the line not being echoed, and the terminal not opening.
  it.each(['sudo', 'sudo rm -rf /'])(
    'typing "%s" echoes it, prints "Access granted. Entering secret mode..." and opens the secret terminal, with no network call',
    async (line) => {
      const user = userEvent.setup()
      const state = openFresh()

      await enter(user, line)

      const text = log().textContent
      expect(text).toContain(line)
      expect(text).toContain('Access granted. Entering secret mode...')
      expect(text.indexOf(line)).toBeLessThan(text.indexOf('Access granted'))
      expect(state.current.terminalOpen).toBe(true)
      expect(askAssistant).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    }
  )

  // Catches the trigger going to Gemini, the reply waiting behind the typing
  // pause, the store not being told, or the visitor's line missing.
  it.each(['1342', '1-3-4-2', 'vroom'])(
    'typing "%s" shows the visitor line, then at once "Firing order confirmed.", sends the Civic by and counts as a find, with no network call',
    async (line) => {
      const user = userEvent.setup()
      const state = openFresh()
      expect(state.current).toMatchObject({ drives: 0, found: false })

      await enter(user, line)

      const text = log().textContent
      expect(text).toContain(`You: ${line}`)
      expect(text).toContain("Mina's assistant: Firing order confirmed.")
      expect(text.indexOf(`You: ${line}`)).toBeLessThan(text.indexOf('Firing order confirmed.'))
      expect(screen.queryByText('Assistant is typing')).toBeNull()
      expect(state.current).toMatchObject({ drives: 1, found: true, terminalOpen: false })
      expect(askAssistant).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    }
  )

  // "vroom" is said to the assistant, not run as a command. Catches it being
  // echoed as a command line ("~> vroom") instead of the visitor's YOU> line.
  it('shows "vroom" as the visitor\'s YOU> line, not after a folder prompt', async () => {
    const user = userEvent.setup()
    openFresh()

    await enter(user, 'vroom')

    expect(lineOf('vroom').querySelector('[aria-hidden="true"]').textContent).toBe('YOU>')
  })

  // Catches "vroom" being sent to Gemini as something the visitor asked
  // (it is shown as a YOU> line, so it would be swept into the history).
  it('the vroom exchange is left out of the history sent with a later question', async () => {
    const user = setUpUser()
    askAssistant.mockResolvedValue('Reply.')
    openFresh()

    await enter(user, 'vroom')
    await enter(user, 'What has he shipped?')
    await settle()

    expect(askAssistant.mock.calls).toEqual([['What has he shipped?', []]])
  })
})

/* At 480px and below the window covers the screen (ChatWindow.css), so the
   page behind it must leave the Tab order. matchMedia is the shared stub,
   given a viewport width; usePageInert.test.jsx covers which neighbours are
   skipped and the release. jsdom has no `inert`, so the hook's property is
   read back as set. */
describe('ChatWidget on a phone', () => {
  // Catches the breakpoint drifting from the CSS one (the page stays
  // reachable behind a full-screen chat at 480px, or goes dead behind a
  // corner window at 481px), or the window not passing the query at all.
  it.each([
    [480, true],
    [481, false],
  ])('at %ipx wide, opening the chat makes the page behind it inert: %s', (width, inert) => {
    stubMatchMedia({ reducedMotion: false, width })
    render(
      <>
        <main data-testid="page" />
        <ChatWidget />
      </>
    )

    showChat()

    expect(screen.getByTestId('page').inert === true).toBe(inert)
  })

  // Catches aria-modal staying "false" on a phone, where the page behind is
  // switched off (screen readers then wander out of the chat), or turning
  // "true" on a desktop, where the page stays usable beside the window.
  it.each([
    [480, 'true'],
    [481, 'false'],
  ])('at %ipx wide, the chat window is aria-modal="%s"', (width, modal) => {
    stubMatchMedia({ reducedMotion: false, width })
    render(<ChatWidget />)

    showChat()

    expect(dialog().getAttribute('aria-modal')).toBe(modal)
  })
})

describe('ChatWidget question box', () => {
  // Catches the Gemini notice not being read with the box (a screen-reader
  // user would type a question without hearing where it goes), or an id in
  // aria-describedby that points at nothing.
  it('is described by the hint, the current folder and the Gemini note, and every id exists', () => {
    render(<ChatWidget />)
    showChat()

    const ids = input().getAttribute('aria-describedby').split(/\s+/)
    expect(ids).toEqual(expect.arrayContaining(['chat-hint', 'chat-cwd', 'chat-note']))
    expect(ids.filter((id) => !document.getElementById(id))).toEqual([])
    expect(document.getElementById('chat-note').textContent).toMatch(/Gemini/)
  })

  // Catches a phone keyboard "correcting" typed commands ("ls" to "is").
  it('turns autocorrect off', () => {
    render(<ChatWidget />)
    showChat()

    expect(input().getAttribute('autocorrect')).toBe('off')
  })
})
