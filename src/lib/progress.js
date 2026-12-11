/*
  progress — which projects a visitor has opened, which one is open now, and
  whether the "all explored" bonus banner is showing.

  One small store for the whole page, kept outside React so anything can use
  it: the cards and list rows open projects, the detail window shows the open
  one, the scoreboard counts, and the achievement banner listens for the last
  one. Components read it with useProgress(); everything else calls the
  functions.

  Only the list of explored ids is saved (localStorage key "mina.explored").
  Browsers can refuse storage (private mode, full quota), so every read and
  write is wrapped: when storage fails the store keeps working in memory.
*/
import { useSyncExternalStore } from 'react'
import { allProjects } from '../data/projects.js'

const KEY = 'mina.explored'
const IDS = allProjects.map((project) => project.id)

export const TOTAL = IDS.length

const listeners = new Set()

// A fresh object on every change, never mutated: useSyncExternalStore
// compares snapshots by identity.
function snapshot({ explored, openId, bonusOpen }) {
  return {
    explored,
    openId,
    bonusOpen,
    count: explored.length,
    total: TOTAL,
    complete: explored.length === TOTAL,
  }
}

let state = snapshot({ explored: [], openId: null, bonusOpen: false })

function update(changes) {
  state = snapshot({ ...state, ...changes })
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function save(explored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(explored))
  } catch {
    // Storage unavailable: progress lasts for this visit only.
  }
}

/* The saved ids, cleaned up: only real project ids, each once. Returns null
   when storage itself cannot be read, so the caller keeps what it has. */
function readSaved() {
  let raw
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return null
  }

  try {
    const saved = JSON.parse(raw)
    if (!Array.isArray(saved)) return []
    return [...new Set(saved)].filter((id) => IDS.includes(id))
  } catch {
    return []
  }
}

/* Opens a project's detail window and counts it as explored. An id that is
   not a real project does nothing. */
export function openProject(id) {
  if (!IDS.includes(id)) return

  const seenBefore = state.explored.includes(id)
  const explored = seenBefore ? state.explored : [...state.explored, id]
  if (!seenBefore) save(explored)

  // The banner opens by itself once: when the last project is first opened.
  const justCompleted = !seenBefore && explored.length === TOTAL
  update({ explored, openId: id, bonusOpen: justCompleted || state.bonusOpen })
}

export function closeProject() {
  if (state.openId !== null) update({ openId: null })
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
  update({ explored: [], openId: null, bonusOpen: false })
}

/* Reopens the bonus banner; only possible once everything is explored. */
export function showBonus() {
  if (state.complete) update({ bonusOpen: true })
}

export function dismissBonus() {
  if (state.bonusOpen) update({ bonusOpen: false })
}

/* Re-reads the saved list. Runs once on load, and again when another tab of
   the site changes it. */
export function syncFromStorage() {
  const explored = readSaved()
  if (explored === null) return
  update({ explored, bonusOpen: state.bonusOpen && explored.length === TOTAL })
}

export function useProgress() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

if (typeof window !== 'undefined') {
  syncFromStorage()
  window.addEventListener('storage', (event) => {
    // key is null when the other tab cleared all storage.
    if (event.key === KEY || event.key === null) syncFromStorage()
  })
}
