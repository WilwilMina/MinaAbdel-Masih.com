/*
  chatUi — whether the chat window is open.

  ChatWidget.jsx renders both the launcher button and the window, but other
  parts of the page will open the chat too, so the open/closed state sits
  here, outside any one component. Components read it with useChatOpen();
  anything can call openChat() or closeChat().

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
