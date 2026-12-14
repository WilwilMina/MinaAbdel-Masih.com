/* The chat widget's canned questions and answers come from data/faq.js, and
   its "something went wrong" fallback gives the profile's email.

   While closed the widget renders only its ASK_MINA.EXE launcher. Whether it
   is open lives in the chat-UI store (src/lib/chatUi.js); most tests open it
   with openChat(), the focus test with the launcher. The store is module
   state, so it is closed again after every test.

   fetch is replaced in the tests that need it, so nothing here reaches
   /api/chat or Gemini. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatWidget from '../../src/components/ChatWidget.jsx'
import { closeChat, openChat } from '../../src/lib/chatUi.js'
import { axeViolations } from '../helpers/axe.js'

vi.mock('../../src/data/bio.js', () => import('../fixtures/profile.js'))
vi.mock('../../src/data/faq.js', () => ({
  questions: [{ key: 'colour', text: 'What is the test colour?', icon: 'fa-user' }],
  answers: { colour: 'The test colour is teal.' },
}))

const ASK_INTRO =
  "Go ahead — ask me anything about Mina's work, skills, or background. Replies here are AI-generated and your question is sent to Google's Gemini, so check anything important with Mina."

const showChat = () => act(() => openChat())
const enterAskMode = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Ask other questions' }))
const typeAndSend = (text) => {
  fireEvent.change(screen.getByLabelText('Ask a question about Mina'), {
    target: { value: text },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
}

const jsonReply = (reply) =>
  new Response(JSON.stringify({ reply }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

afterEach(() => {
  act(() => closeChat())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ChatWidget', () => {
  // Adapted for R12/R13: the visitor sees the safe fixed text plus the
  // profile's email, and the canned questions come back.
  it("R13: on failure shows the safe error with the profile's email and returns to the FAQ buttons", async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down.')))
    render(<ChatWidget />)
    showChat()

    enterAskMode()
    typeAndSend('Anyone there?')

    expect(
      await screen.findByText(
        'The assistant is unavailable right now. You can still use the questions below, or email Mina at person@test.example.'
      )
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'What is the test colour?' })).toBeTruthy()
    expect(screen.queryByLabelText('Ask a question about Mina')).toBeNull()
  })

  it("R13: sends only the visitor's own earlier questions as history", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonReply('Reply one.'))
      .mockResolvedValueOnce(jsonReply('Reply two.'))
    vi.stubGlobal('fetch', fetchMock)
    render(<ChatWidget />)
    showChat()
    enterAskMode()

    typeAndSend('First?')
    await screen.findByText('Reply one.')
    typeAndSend('Second?')
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      message: 'Second?',
      history: ['First?'],
    })
  })

  it('R14 + R16: while the bot is typing, the live log announces it and the buttons stay focusable with aria-disabled', () => {
    vi.useFakeTimers()
    render(<ChatWidget />)
    showChat()

    const log = screen.getByRole('log')
    expect(log.getAttribute('aria-live')).toBe('polite')

    const canned = screen.getByRole('button', { name: 'What is the test colour?' })
    const ask = screen.getByRole('button', { name: 'Ask other questions' })
    fireEvent.click(canned)
    expect(within(log).getByText('Assistant is typing')).toBeTruthy()

    // R16 (revised): aria-disabled, never the disabled attribute, so the
    // buttons stay focusable and Chromium does not drop focus to <body>.
    for (const button of [canned, ask]) {
      expect({ aria: button.getAttribute('aria-disabled'), disabled: button.hasAttribute('disabled') })
        .toEqual({ aria: 'true', disabled: false })
    }

    act(() => {
      vi.runAllTimers()
    })
    expect(screen.queryByText('Assistant is typing')).toBeNull()
    // Removed outright when typing ends, not left as "false".
    for (const button of [canned, ask]) {
      expect(button.hasAttribute('aria-disabled')).toBe(false)
    }
  })

  // Also catches the FAQ answer appearing before the typing pause, or not
  // coming from data/faq.js.
  it('R16: a canned question is answered from the FAQ data after the typing pause; focus stays on it and a second click while typing adds nothing', async () => {
    // shouldAdvanceTime: Testing Library's async wrapper waits on a real
    // setTimeout(0); a fully frozen clock would hang it. The 1 s typing pause
    // is still far longer than this test's clicks take.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<ChatWidget />)
    showChat()

    const canned = screen.getByRole('button', { name: 'What is the test colour?' })
    await user.click(canned)
    expect(document.activeElement).toBe(canned)

    await user.click(canned)
    const log = screen.getByRole('log')
    expect(within(log).getAllByText('What is the test colour?')).toHaveLength(1)
    expect(within(log).queryByText('The test colour is teal.')).toBeNull()

    act(() => {
      vi.runAllTimers()
    })
    expect(within(log).getAllByText('The test colour is teal.')).toHaveLength(1)
  })

  // D: the Ask-mode input must not be `disabled` while a reply is pending —
  // Chromium would drop focus to <body>. readOnly keeps it focusable.
  it('D: the input stays focused and read-only while waiting, is editable after the reply, and a failure moves focus to the dialog', async () => {
    const pending = []
    const fetchMock = vi.fn(
      () => new Promise((resolve, reject) => pending.push({ resolve, reject }))
    )
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<ChatWidget />)
    showChat()
    await user.click(screen.getByRole('button', { name: 'Ask other questions' }))

    const input = screen.getByLabelText('Ask a question about Mina')
    await user.type(input, 'First?{Enter}')

    // Waiting for the reply.
    expect({
      readOnly: input.readOnly,
      disabled: input.disabled,
      focused: document.activeElement === input,
    }).toEqual({ readOnly: true, disabled: false, focused: true })

    // A second submit while waiting sends nothing.
    fireEvent.change(input, { target: { value: 'Again?' } })
    fireEvent.submit(input.closest('form'))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // The reply arrives: still focused, editable again.
    await act(async () => pending[0].resolve(jsonReply('Reply one.')))
    await screen.findByText('Reply one.')
    expect({ readOnly: input.readOnly, focused: document.activeElement === input }).toEqual({
      readOnly: false,
      focused: true,
    })

    // The next request fails: Ask mode closes and focus goes to the dialog.
    await user.clear(input)
    await user.type(input, 'Second?{Enter}')
    await act(async () => pending[1].reject(new TypeError('Failed to fetch')))
    await screen.findByText(/The assistant is unavailable right now\./)
    expect(screen.queryByLabelText('Ask a question about Mina')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('dialog'))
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

  it('R17: labels the assistant as AI in the header and in the Ask-mode intro', () => {
    render(<ChatWidget />)
    showChat()

    expect(within(screen.getByRole('dialog')).getByText('AI assistant')).toBeTruthy()
    expect(screen.queryByText('online')).toBeNull()

    enterAskMode()
    expect(screen.getByText(ASK_INTRO)).toBeTruthy()
  })
})
