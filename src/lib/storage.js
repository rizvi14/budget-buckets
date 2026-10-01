import { emptySession } from '../state/session.js'

const KEY = 'budget-buckets:v1'

// Storage can be missing or throw (private windows, blocked site data); the app then just doesn't autosave.
export function loadSession() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw)
    if (!Array.isArray(saved?.buckets) || !Array.isArray(saved?.transactions) || typeof saved.assignments !== 'object') return null
    return { ...emptySession, ...saved }
  } catch {
    return null
  }
}

export function saveSession(session) {
  try {
    localStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Quota or access error: keep working without autosave.
  }
}
