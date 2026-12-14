/*
  chatUi — whether the chat window is open.

  The open/closed state sits here, outside any one component, so the
  launcher (ChatWidget.jsx) and the window (ChatWindow.jsx) share it, and
  anything else on the page could open the chat later. Components read it
  with useChatOpen(); anything can call openChat() or closeChat().

  Starts closed on every visit; nothing is saved.
*/
import { useSyncExternalStore } from 'react'

let open = false
const listeners = new Set()

function set(next) {
  if (next === open) return
  open = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const openChat = () => set(true)
export const closeChat = () => set(false)

export function useChatOpen() {
  return useSyncExternalStore(subscribe, () => open, () => false)
}
