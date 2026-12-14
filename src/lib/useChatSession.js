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

  A typed line that is a terminal command (lib/commands.js: ls, cd, cat...)
  is run in the browser and never sent anywhere. Commands are not part of
  the conversation: they are left out of the history given to the AI.

  Two typed lines are easter eggs (lib/secrets.js) and also stay in the
  browser: "sudo" opens the secret terminal, and the Civic's firing order
  ("1342", or "vroom") sends a pixel Civic across the screen.

  Returns { messages, waiting, cwd, choose, ask }. `cwd` is the folder the
  prompt is in. Each message is { who, text }, where `who` is 'bot', 'user',
  'cmd' (a typed command; `prompt` holds the folder it was typed in) or
  'out' (what a command printed), plus an `id` to key it by. An 'out' line
  with `hidden: true` is for screen readers only: "cd" and "clear" print
  nothing on screen, so they say what happened that way.
*/
import { useEffect, useRef, useState } from 'react'
import { bio } from '../data/bio.js'
import { answers } from '../data/faq.js'
import { askAssistant } from './assistant.js'
import { HOME, runCommand } from './commands.js'
import { localAnswer } from './localAnswers.js'
import { driveBy, openTerminal, secretFor } from './secrets.js'
import { carryOut, commandLines } from './terminal.js'

const INTRO = "Hi, I'm Mina's assistant. Pick a question below, or type your own."
const NO_ANSWER = `I don't have an answer for that one. Try one of the question buttons below, or email Mina at ${bio.email}.`

const REPLY_PAUSE_MS = 700
const RETRY_AFTER_MS = 60_000

const localReply = (text) => localAnswer(text) ?? NO_ANSWER

export function useChatSession() {
  const [messages, setMessages] = useState([{ id: 0, who: 'bot', text: INTRO }])
  const [waiting, setWaiting] = useState(false)
  const [cwd, setCwd] = useState(HOME)
  const timer = useRef(null)
  // When the AI service last failed; typed questions stay local until then.
  const localUntil = useRef(0)
  // Every line gets its own id, used as its key in the list. Without one, a
  // second "clear" would leave the same hidden "Screen cleared." line in
  // place and a screen reader would say nothing.
  const lastId = useRef(0)
  const line = (who, text, extra) => ({ id: (lastId.current += 1), who, text, ...extra })

  useEffect(() => () => clearTimeout(timer.current), [])

  const add = (who, text) => {
    const added = line(who, text)
    setMessages((prev) => [...prev, added])
  }

  const choose = (question) => {
    if (waiting) return
    add('user', question.text)
    setWaiting(true)
    timer.current = setTimeout(() => {
      add('bot', answers[question.key])
      setWaiting(false)
    }, REPLY_PAUSE_MS)
  }

  const run = (text, result) => {
    const lines = commandLines(text, result, cwd, line)
    setMessages((prev) => (result.clear ? lines : [...prev, ...lines]))
    if (result.cwd) setCwd(result.cwd)
    carryOut(result)
  }

  const ask = async (raw) => {
    const text = raw.trim()
    if (!text || waiting) return

    const secret = secretFor(text)
    if (secret === 'terminal') {
      run(text, { output: 'Access granted. Entering secret mode...' })
      openTerminal()
      return
    }
    if (secret === 'civic') {
      // Marked as an egg so it is not sent to the AI as an earlier question.
      setMessages((prev) => [
        ...prev,
        line('user', text, { egg: true }),
        line('bot', 'Firing order confirmed.'),
      ])
      driveBy()
      return
    }

    const command = runCommand(text, cwd)
    if (command) {
      run(text, command)
      return
    }

    // Everything the visitor asked before, typed or chosen; never bot text.
    const earlier = messages.filter((m) => m.who === 'user' && !m.egg).map((m) => m.text)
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

  return { messages, waiting, cwd, choose, ask }
}
