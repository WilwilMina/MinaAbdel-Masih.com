/*
  useChatSession — the conversation behind the chat window: the lines shown,
  whether a reply is on its way, and the two ways a visitor can ask.

    choose(question)  a quick-question button. Answered from data/faq.js
                      after a short pause; never touches the network.
    ask(text)         a typed question. Goes to the AI service through
                      lib/assistant.js. If that fails for any reason the
                      visitor never sees an error: the question is answered
                      from the site's own data (lib/localAnswers.js) instead,
                      and so are the next ones for a minute, after which the
                      AI service is tried again.

  Returns { messages, waiting, choose, ask }. Each message is
  { who: 'bot' | 'user', text }.
*/
import { useEffect, useRef, useState } from 'react'
import { bio } from '../data/bio.js'
import { answers } from '../data/faq.js'
import { askAssistant } from './assistant.js'
import { localAnswer } from './localAnswers.js'

const INTRO = "Hi, I'm Mina's assistant. Pick a question below, or type your own."
const NO_ANSWER = `I don't have an answer for that one. Try one of the question buttons below, or email Mina at ${bio.email}.`

const REPLY_PAUSE_MS = 700
const RETRY_AFTER_MS = 60_000

const localReply = (text) => localAnswer(text) ?? NO_ANSWER

export function useChatSession() {
  const [messages, setMessages] = useState([{ who: 'bot', text: INTRO }])
  const [waiting, setWaiting] = useState(false)
  const timer = useRef(null)
  // When the AI service last failed; typed questions stay local until then.
  const localUntil = useRef(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  const add = (who, text) => setMessages((prev) => [...prev, { who, text }])

  const choose = (question) => {
    if (waiting) return
    add('user', question.text)
    setWaiting(true)
    timer.current = setTimeout(() => {
      add('bot', answers[question.key])
      setWaiting(false)
    }, REPLY_PAUSE_MS)
  }

  const ask = async (raw) => {
    const text = raw.trim()
    if (!text || waiting) return

    // Everything the visitor sent before, typed or chosen; never bot text.
    const earlier = messages.filter((m) => m.who === 'user').map((m) => m.text)
    add('user', text)

    if (Date.now() < localUntil.current) {
      add('bot', localReply(text))
      return
    }

    setWaiting(true)
    try {
      add('bot', await askAssistant(text, earlier))
    } catch {
      localUntil.current = Date.now() + RETRY_AFTER_MS
      add('bot', localReply(text))
    } finally {
      setWaiting(false)
    }
  }

  return { messages, waiting, choose, ask }
}
