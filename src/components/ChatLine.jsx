/*
  ChatLine — one line of the chat log. Rendered by ChatWindow.

  Props (one of):
    msg     { who, text, prompt? } from lib/useChatSession.js. `who` decides
            the look:
              'bot'   MINA> then the reply
              'user'  YOU> then the visitor's question
              'cmd'   a typed command, after the folder it was typed in
                      ("~/projects> ls"). With `root: true` the prompt
                      ends in "#", as a root shell's does (the secret
                      terminal).
              'out'   what a command printed: no speaker, kept as typed so
                      lists line up. With `hidden: true` it is read out by
                      screen readers but not shown.
    typing  true for the line shown while a reply is on its way: MINA> and
            a blinking block cursor.

  The visible tags (MINA>, YOU>, the folder prompt) are hidden from screen
  readers, which get a plain "Mina's assistant: " or "You: " instead.
*/
import './ChatLine.css'

const SPEAKER = {
  bot: { tag: 'MINA>', name: "Mina's assistant: " },
  user: { tag: 'YOU>', name: 'You: ' },
}

function ChatLine({ msg, typing = false }) {
  if (typing) {
    return (
      <p className="chat-line bot">
        <span className="chat-who" aria-hidden="true">{SPEAKER.bot.tag}</span>
        <span className="chat-cursor" aria-hidden="true"></span>
        <span className="visually-hidden">Assistant is typing</span>
      </p>
    )
  }

  if (msg.who === 'out') {
    return (
      <p className={msg.hidden ? 'visually-hidden' : 'chat-line out'}>
        <span className="chat-text">{msg.text}</span>
      </p>
    )
  }

  const tag = msg.who === 'cmd' ? `${msg.prompt}${msg.root ? '#' : '>'}` : SPEAKER[msg.who].tag
  const name = msg.who === 'bot' ? SPEAKER.bot.name : SPEAKER.user.name

  return (
    <p className={`chat-line ${msg.who}`}>
      <span className="chat-who" aria-hidden="true">{tag}</span>
      <span className="visually-hidden">{name}</span>
      <span className="chat-text">{msg.text}</span>
    </p>
  )
}

export default ChatLine
