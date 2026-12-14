/*
  ChatWidget — the assistant: a launcher button fixed to the bottom-right
  corner ("ASK_MINA.EXE" with a pixel speech bubble) and the terminal-style
  chat window it opens (ChatWindow.jsx). No props. The launcher hides while
  the window is open.

  Open/closed state lives in lib/chatUi.js so other parts of the page can
  open the chat too. The conversation lives in lib/useChatSession.js and is
  held here, not in the window, so closing the chat does not wipe it.

  Focus moves into the window when it opens (ChatWindow does that) and back
  to the launcher (#chat-launcher) when it closes.
*/
import { useEffect, useRef } from 'react'
import { openChat, useChatOpen } from '../lib/chatUi.js'
import { useChatSession } from '../lib/useChatSession.js'
import ChatWindow from './ChatWindow.jsx'
import PixelIcon from './PixelIcon.jsx'
import './ChatWidget.css'

function ChatWidget() {
  const open = useChatOpen()
  const session = useChatSession()
  const wasOpen = useRef(false)

  // Back to the launcher on close (but not when the page first loads).
  useEffect(() => {
    if (!open && wasOpen.current) document.getElementById('chat-launcher')?.focus()
    wasOpen.current = open
  }, [open])

  if (open) return <ChatWindow session={session} />

  return (
    <button type="button" id="chat-launcher" className="chat-launcher" onClick={openChat}>
      <PixelIcon name="chat" />
      <span className="chat-launcher-label">ASK_MINA.EXE</span>
      <span className="visually-hidden">, open chat</span>
    </button>
  )
}

export default ChatWidget
