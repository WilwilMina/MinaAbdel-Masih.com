/*
  ChatWidget — the assistant: a launcher button fixed to the bottom-right
  corner ("ASK_MINA.EXE" with a pixel speech bubble) and the chat window it
  opens. No props. The launcher hides while the window is open.
  Open/closed state lives in lib/chatUi.js so other parts of the page can
  open the chat too.

  Two modes:
    FAQ (default)  — the original canned question buttons. Instant, free, and
                     what most visitors will use. The questions and answers
                     live in data/faq.js.
    Ask            — opened via "Ask other questions". Reveals a text input
                     whose messages go through lib/assistant.js to Gemini
                     (grounded in src/data). Falls back to the canned answers
                     if that fails.

  Accessibility: the messages are a polite live log, focus moves into the
  dialog on open and back to the launcher (#chat-launcher) on close, and
  Escape closes it.

  The canned path never touches the network, so the widget still works with no
  API key, no quota, and no connection.
*/
import { useEffect, useRef, useState } from 'react'
import { bio } from '../data/bio.js'
import { questions, answers } from '../data/faq.js'
import { MAX_MESSAGE_CHARS } from '../data/chatLimits.js'
import { askAssistant } from '../lib/assistant.js'
import { closeChat, openChat, useChatOpen } from '../lib/chatUi.js'
import PixelIcon from './PixelIcon.jsx'
import './ChatWidget.css'

const INTRO = "Hi! I'm Mina's assistant. Ask me a question below 👇"
const ASK_INTRO =
  "Go ahead — ask me anything about Mina's work, skills, or background. Replies here are AI-generated and your question is sent to Google's Gemini, so check anything important with Mina."

const BotAvatar = () => (
  <span className="msg-avatar"><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span>
)

function ChatWidget() {
  const open = useChatOpen()
  const [messages, setMessages] = useState([{ who: 'bot', text: INTRO }])
  const [typing, setTyping] = useState(false)
  const [askMode, setAskMode] = useState(false)
  const [draft, setDraft] = useState('')
  const bodyRef = useRef(null)
  const inputRef = useRef(null)
  const timerRef = useRef(null)
  const dialogRef = useRef(null)
  const wasOpen = useRef(false)

  // Auto-scroll to the newest message whenever content changes.
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, typing, open, askMode])

  // Focus into the dialog on open; back to the launcher on close (not on mount).
  useEffect(() => {
    if (open) dialogRef.current?.focus()
    else if (wasOpen.current) document.getElementById('chat-launcher')?.focus()
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (askMode) inputRef.current?.focus()
  }, [askMode])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const addMessage = (who, text) => setMessages((prev) => [...prev, { who, text }])

  const handleQuestion = (q) => {
    if (typing) return
    addMessage('user', q.text)
    setTyping(true)
    timerRef.current = setTimeout(() => {
      addMessage('bot', answers[q.key])
      setTyping(false)
    }, 1000)
  }

  /* While the bot is typing the option buttons are aria-disabled, not
     disabled: a browser moves focus to <body> when the focused button becomes
     disabled, which would lose a keyboard user's place. So the handlers
     ignore clicks themselves. */
  const openAskMode = () => {
    if (typing) return
    setAskMode(true)
    addMessage('bot', ASK_INTRO)
  }

  const handleSend = async (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || typing) return

    // Everything the visitor sent before, typed or chosen; never bot text.
    const earlier = messages.filter((m) => m.who === 'user').map((m) => m.text)
    addMessage('user', text)
    setDraft('')
    setTyping(true)

    try {
      addMessage('bot', await askAssistant(text, earlier))
    } catch (err) {
      addMessage(
        'bot',
        `${err.message} You can still use the questions below, or email Mina at ${bio.email}.`
      )
      setAskMode(false)
      // The input is about to go away; keep focus inside the chat.
      dialogRef.current?.focus()
    } finally {
      setTyping(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') closeChat()
  }

  return (
    <>
      {!open && (
        <button type="button" id="chat-launcher" className="chat-launcher" onClick={openChat}>
          <PixelIcon name="chat" />
          <span className="chat-launcher-label">ASK_MINA.EXE</span>
          <span className="visually-hidden">, open chat</span>
        </button>
      )}

      {open && (
        <div
          className="chat-window"
          role="dialog"
          aria-modal="false"
          aria-label="Mina's assistant"
          tabIndex={-1}
          ref={dialogRef}
          onKeyDown={handleKeyDown}
        >
          <div className="chat-header">
            <div className="chat-header-left">
              <span className="chat-avatar"><i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span>
              <div>
                <div className="chat-title">Mina's Assistant</div>
                <div className="chat-online"><span className="dot"></span> AI assistant</div>
              </div>
            </div>
            <button className="chat-close" onClick={closeChat} aria-label="Minimize chat">
              <i className="fa-solid fa-chevron-down" aria-hidden="true"></i>
            </button>
          </div>

          <div className="chat-body" ref={bodyRef}>
            <div className="chat-log" role="log" aria-live="polite">
              {messages.map((msg, i) => (
                <div className={`chat-message ${msg.who}`} key={i}>
                  {msg.who === 'bot' && <BotAvatar />}
                  <div className="msg-bubble">{msg.text}</div>
                </div>
              ))}

              {typing && (
                <div className="chat-message bot">
                  <BotAvatar />
                  <div className="msg-bubble typing-dots" aria-hidden="true">
                    <span></span><span></span><span></span>
                  </div>
                  <span className="chat-sr-only">Assistant is typing</span>
                </div>
              )}
            </div>

            {!askMode && (
              <div className="chat-options">
                {questions.map((q) => (
                  <button
                    className="chat-option"
                    key={q.key}
                    onClick={() => handleQuestion(q)}
                    aria-disabled={typing || undefined}
                  >
                    <i className={`fa-solid ${q.icon}`} aria-hidden="true"></i> {q.text}
                  </button>
                ))}
                <button
                  className="chat-option chat-option-ask"
                  onClick={openAskMode}
                  aria-disabled={typing || undefined}
                >
                  <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i> Ask other questions
                </button>
              </div>
            )}
          </div>

          {askMode && (
            <form className="chat-input-row" onSubmit={handleSend}>
              <button
                type="button"
                className="chat-back"
                onClick={() => setAskMode(false)}
                aria-label="Back to common questions"
                title="Back to common questions"
              >
                <i className="fa-solid fa-list-ul" aria-hidden="true"></i>
              </button>
              <input
                ref={inputRef}
                className="chat-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={MAX_MESSAGE_CHARS}
                placeholder="Ask about Mina…"
                aria-label="Ask a question about Mina"
                // Read-only, not disabled, while waiting: disabling would drop focus.
                readOnly={typing}
              />
              <button
                type="submit"
                className="chat-send"
                disabled={typing || !draft.trim()}
                aria-label="Send message"
              >
                <i className="fa-solid fa-paper-plane" aria-hidden="true"></i>
              </button>
            </form>
          )}
        </div>
      )}
    </>
  )
}

export default ChatWidget
