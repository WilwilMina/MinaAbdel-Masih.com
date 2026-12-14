/*
  ChatWindow — the open chat, drawn as a terminal: title bar, scrolling log,
  the quick-question buttons, and a prompt line for typed questions.
  Rendered by ChatWidget only while the chat is open.

  Props: `session`, from lib/useChatSession.js ({ messages, waiting, choose,
  ask }). The conversation lives there, so it survives the window closing.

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
import { usePageInert } from '../lib/usePageInert.js'
import PixelIcon from './PixelIcon.jsx'
import './ChatWindow.css'

const SPEAKER = {
  bot: { tag: 'MINA>', name: "Mina's assistant: " },
  user: { tag: 'YOU>', name: 'You: ' },
}

// Must match the phone rule at the end of ChatWindow.css.
const FULL_SCREEN = '(max-width: 480px)'

function ChatLine({ who, named = true, children }) {
  return (
    <p className={`chat-line ${who}`}>
      <span className="chat-who" aria-hidden="true">{SPEAKER[who].tag}</span>
      {named && <span className="visually-hidden">{SPEAKER[who].name}</span>}
      {children}
    </p>
  )
}

function ChatWindow({ session }) {
  const { messages, waiting, choose, ask } = session
  const [draft, setDraft] = useState('')
  const windowRef = useRef(null)
  const bodyRef = useRef(null)
  const inputRef = useRef(null)

  usePageInert(windowRef, FULL_SCREEN)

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
      aria-modal="false"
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

      <div className="chat-body" ref={bodyRef}>
        <p className="chat-boot" aria-hidden="true">SESSION STARTED · TYPE OR PICK A QUESTION</p>
        <div className="chat-log" role="log" aria-live="polite">
          {messages.map((msg, i) => (
            <ChatLine who={msg.who} key={i}>
              <span className="chat-text">{msg.text}</span>
            </ChatLine>
          ))}
          {waiting && (
            <ChatLine who="bot" named={false}>
              <span className="chat-cursor" aria-hidden="true"></span>
              <span className="visually-hidden">Assistant is typing</span>
            </ChatLine>
          )}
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
        <span className="chat-prompt" aria-hidden="true">&gt;</span>
        <input
          ref={inputRef}
          className="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_MESSAGE_CHARS}
          placeholder="Ask about Mina"
          aria-label="Ask a question about Mina"
          autoComplete="off"
          readOnly={waiting}
        />
        <button type="submit" className="chat-send" disabled={waiting || !draft.trim()}>
          Send<span className="visually-hidden"> message</span>
        </button>
      </form>

      <p className="chat-note">
        Typed questions are sent to Google's Gemini. Replies may be AI-generated, so check
        anything important with Mina.
      </p>
    </div>
  )
}

export default ChatWindow
