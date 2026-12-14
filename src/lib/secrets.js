/*
  secrets — the site's easter eggs: whether the secret terminal is open, how
  many times the Civic has been sent driving, and whether this visitor has
  ever found one of them.

  Only "found" is saved (localStorage key "mina.secret"), so the achievement
  banner can mention it on a later visit. Everything else starts fresh on
  every page load.

    secretFor(text)  which egg a line typed in the chat sets off:
                     'terminal' ("sudo ..."), 'civic' (the Civic's firing
                     order "1342", or "vroom"), or null
    logoClicked()    call on every click of the nav logo; five within three
                     seconds open the terminal. Returns true for the click
                     that opened it.
    openTerminal()   show the full-screen terminal (SecretTerminal.jsx)
    closeTerminal()  back to the normal site
    driveBy()        send the pixel Civic across the screen (CivicDriveBy.jsx)
    useSecrets()     { found, terminalOpen, drives } for components

  Callers: lib/useChatSession.js (what is typed in the chat) and Nav.jsx (the
  logo).
*/
import { useSyncExternalStore } from 'react'

const KEY = 'mina.secret'
const LOGO_CLICKS = 5
const LOGO_WINDOW_MS = 3000

const listeners = new Set()

function readFound() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    // Storage can be blocked (private mode, strict settings): carry on.
    return false
  }
}

// A fresh object on every change, never mutated: useSyncExternalStore
// compares snapshots by identity.
let state = { found: typeof window !== 'undefined' && readFound(), terminalOpen: false, drives: 0 }

function update(changes) {
  state = { ...state, ...changes }
  listeners.forEach((listener) => listener())
}

/* The change that records "found", saving it the first time. */
function markFound() {
  if (state.found) return {}
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // Not saved; it still counts for this visit.
  }
  return { found: true }
}

export function secretFor(text) {
  const typed = String(text).trim().toLowerCase()
  if (typed.split(/\s+/)[0] === 'sudo') return 'terminal'
  // "1-3-4-2", "1 3 4 2" and "Vroom vroom!" count too.
  const bare = typed.replace(/[^a-z0-9]/g, '')
  return bare === '1342' || /^(vroom)+$/.test(bare) ? 'civic' : null
}

export function openTerminal() {
  if (!state.terminalOpen) update({ terminalOpen: true, ...markFound() })
}

export function closeTerminal() {
  if (state.terminalOpen) update({ terminalOpen: false })
}

export function driveBy() {
  update({ drives: state.drives + 1, ...markFound() })
}

// When the most recent logo clicks happened, oldest first.
let logoClicks = []

export function logoClicked(now = Date.now()) {
  logoClicks = [...logoClicks, now].slice(-LOGO_CLICKS)
  if (logoClicks.length < LOGO_CLICKS || now - logoClicks[0] > LOGO_WINDOW_MS) return false
  logoClicks = []
  openTerminal()
  return true
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSecrets() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
