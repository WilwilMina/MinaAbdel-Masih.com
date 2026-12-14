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
   fake clock by 2000 ms rather than pinning it. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatWidget from '../../src/components/ChatWidget.jsx'
import { closeChat, openChat } from '../../src/lib/chatUi.js'
import { askAssistant } from '../../src/lib/assistant.js'
import { answers, questions } from '../../src/data/faq.js'
import { MAX_MESSAGE_CHARS } from '../../src/data/chatLimits.js'
import { axeViolations } from '../helpers/axe.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/lib/assistant.js', () => ({ askAssistant: vi.fn() }))

const FAKE_EMAIL = 'person@test.example'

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
  // control, invalid ARIA on the log, or a broken role structure.
  it('has no axe violations when open', async () => {
    const { container } = render(<ChatWidget />)
    showChat()

    expect(await axeViolations(container)).toEqual([])
  })
})
