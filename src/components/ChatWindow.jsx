/*
  ChatWindow — the open chat, drawn as a terminal: title bar, scrolling log
  (one ChatLine per entry), the quick-question buttons, and a prompt line for
  typed questions and commands. The prompt shows the current folder.
  Rendered by ChatWidget only while the chat is open.

  Props: `session`, from lib/useChatSession.js ({ messages, waiting, cwd,
  choose, ask }). The conversation lives there, so it survives the window closing.

  Accessibility: the window takes focus when it opens so its name is read
  out, the log is a polite live region, and Escape closes it. While a reply
  is on its way the quick buttons are aria-disabled and the input is
  read-only, not disabled: a browser drops focus from a control the moment it
  becomes disabled, which would lose a keyboard user's place. On a phone the
  window covers the whole screen, so the page behind it is made inert.
*/
import { useEffect, useRef, useState } from 'react'
import { questions } from '../data/faq.js'
import { MAX_MESSAGE_CHARS } from '../data/chatLimits.js'
import { closeChat } from '../lib/chatUi.js'
import { useMediaQuery } from '../lib/useMediaQuery.js'
import { usePageInert } from '../lib/usePageInert.js'
import ChatLine from './ChatLine.jsx'
import PixelIcon from './PixelIcon.jsx'
import './ChatWindow.css'

// Must match the phone rule at the end of ChatWindow.css.
const FULL_SCREEN = '(max-width: 480px)'

function ChatWindow({ session }) {
  const { messages, waiting, cwd, choose, ask } = session
  const [draft, setDraft] = useState('')
  const windowRef = useRef(null)
  const bodyRef = useRef(null)
  const inputRef = useRef(null)

  // On a phone the chat covers the whole screen and the page behind it is
  // switched off, so there it is a true modal and says so.
  const fullScreen = useMediaQuery(FULL_SCREEN)
  usePageInert(windowRef, fullScreen)

  useEffect(() => {
    windowRef.current?.focus()
  }, [])

  // Keep the newest line in view.
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, waiting])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!draft.trim() || waiting) return
    ask(draft)
    setDraft('')
    // Send is about to be disabled (the draft is empty), which would drop a
    // keyboard user who pressed it onto the page: put them back in the box.
    inputRef.current?.focus()
  }

  return (
    <div
      className="chat-window"
      role="dialog"
      aria-modal={fullScreen ? 'true' : 'false'}
      aria-label="Mina's assistant"
      tabIndex={-1}
      ref={windowRef}
      onKeyDown={(e) => e.key === 'Escape' && closeChat()}
    >
      <div className="chat-bar">
        <span className="chat-bar-title">
          <PixelIcon name="chat" />
          ASK_MINA.EXE
        </span>
        <button type="button" className="chat-close" onClick={closeChat} aria-label="Minimize chat">
          <PixelIcon name="down" />
        </button>
      </div>

      {/* A tab stop, so the conversation can be scrolled with the arrow keys
          once it is longer than the window. */}
      <div className="chat-body" ref={bodyRef} tabIndex={0} role="group" aria-label="Conversation">
        <p className="chat-boot" id="chat-hint">Ask a question, or type "help" for commands.</p>
        <div className="chat-log" role="log" aria-live="polite">
          {messages.map((msg) => (
            <ChatLine msg={msg} key={msg.id} />
          ))}
          {waiting && <ChatLine typing />}
        </div>
      </div>

      <div className="chat-options" role="group" aria-labelledby="chat-options-label">
        <p className="chat-options-label" id="chat-options-label">QUICK QUESTIONS</p>
        {questions.map((q) => (
          <button
            type="button"
            className="chat-option"
            key={q.key}
            onClick={() => choose(q)}
            aria-disabled={waiting || undefined}
          >
            <PixelIcon name="play" />
            {q.text}
          </button>
        ))}
      </div>

      <form className="chat-input-row" onSubmit={handleSubmit}>
        <span className="chat-prompt" aria-hidden="true">{cwd}&gt;</span>
        <span className="visually-hidden" id="chat-cwd">Current folder: {cwd}</span>
        <input
          ref={inputRef}
          className="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_MESSAGE_CHARS}
          placeholder="Ask about Mina"
          aria-label="Ask a question about Mina"
          aria-describedby="chat-hint chat-cwd chat-note"
          autoComplete="off"
          autoCorrect="off"
          readOnly={waiting}
        />
        <button type="submit" className="chat-send" disabled={waiting || !draft.trim()}>
          Send<span className="visually-hidden"> message</span>
        </button>
      </form>

      <p className="chat-note" id="chat-note">
        Typed questions are sent to Google's Gemini. Replies may be AI-generated, so check
        anything important with Mina.
      </p>
    </div>
  )
}

export default ChatWindow
