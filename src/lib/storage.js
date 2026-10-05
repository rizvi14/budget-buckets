import { del, get, set } from 'idb-keyval'
import { emptySession } from '../state/session.js'
import { fetchServerBackup } from './backup.js'
import { addMonth, createMonth, emptyLibrary, ensureCurrent, isLibrary, mergeLibraries } from './library.js'

const KEY = 'library'
// v0.1 kept a single session in localStorage; it becomes the first month of the library.
const LEGACY_KEY = 'budget-buckets:v1'

// Browser storage can be missing or throw (private windows, blocked site data). The app then
// runs from the server backup and memory alone.
export async function loadLibrary() {
  let local = null
  try {
    const stored = await get(KEY)
    if (isLibrary(stored)) local = { ...emptyLibrary, ...stored }
  } catch {
    // fall through to legacy / backup
  }
  if (!local) local = readLegacy()

  // Merging (not just "restore if empty") means a second browser, or a browser whose data
  // was cleared, picks up everything the backup folder has.
  const backup = await fetchServerBackup()
  if (!backup) return { library: ensureCurrent(local ?? emptyLibrary), restored: 0 }
  const { library, added } = mergeLibraries(local ?? emptyLibrary, backup)
  return { library, restored: added }
}

export async function saveLibrary(library) {
  try {
    await set(KEY, library)
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Keep working; the server backup still has it.
  }
}

export async function clearStoredLibrary() {
  try {
    await del(KEY)
  } catch {
    // nothing to clear
  }
}

function readLegacy() {
  try {
    const saved = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')
    if (!Array.isArray(saved?.buckets) || !Array.isArray(saved?.transactions)) return null
    return addMonth(emptyLibrary, createMonth({ ...emptySession, ...saved }))
  } catch {
    return null
  }
}
