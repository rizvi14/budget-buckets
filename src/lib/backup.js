import { downloadText } from './exportCsv.js'
import { isLibrary } from './library.js'

const ENDPOINT = `${import.meta.env.BASE_URL}__backup`

// The local server's copy, or null when there isn't one (or the app is served statically,
// where the route falls through to index.html and fails the library check).
export async function fetchServerBackup() {
  try {
    const res = await fetch(ENDPOINT, { headers: { Accept: 'application/json' } })
    if (!res.ok || res.status === 204) return null
    const data = await res.json()
    return isLibrary(data) ? data : null
  } catch {
    return null
  }
}

// Resolves to a status: { state: 'saved', at, dir } | { state: 'unavailable' } | { state: 'error', message }
export async function pushServerBackup(library) {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(library),
    })
    if (res.status === 404 || res.status === 405) return { state: 'unavailable' }
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { state: 'error', message: body.error ?? `HTTP ${res.status}` }
    return { state: 'saved', at: body.savedAt, dir: body.dir }
  } catch {
    return { state: 'unavailable' }
  }
}

export function downloadBackup(library) {
  const d = new Date()
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  downloadText(`budget-buckets-backup-${stamp}.json`, JSON.stringify(library, null, 2), 'application/json')
}

export async function readBackupFile(file) {
  let data
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error(`"${file.name}" isn't a backup file (it isn't valid JSON).`)
  }
  if (!isLibrary(data)) throw new Error(`"${file.name}" isn't a Budget Buckets backup.`)
  return data
}
