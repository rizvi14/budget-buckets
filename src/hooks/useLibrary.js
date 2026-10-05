import { useEffect, useState } from 'react'
import { pushServerBackup } from '../lib/backup.js'
import { loadLibrary, saveLibrary } from '../lib/storage.js'

const SAVE_DELAY = 250
const BACKUP_DELAY = 1500

// Loads the library once, then autosaves every change to browser storage and,
// a moment later, backs it up to the local server's backups/ folder.
export function useLibrary() {
  const [library, setLibrary] = useState(null)
  const [restored, setRestored] = useState(0)
  const [backup, setBackup] = useState({ state: 'idle' })

  useEffect(() => {
    let alive = true
    loadLibrary().then(result => {
      if (!alive) return
      setLibrary(result.library)
      setRestored(result.restored)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!library) return
    const timer = setTimeout(() => saveLibrary(library), SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [library])

  useEffect(() => {
    if (!library) return
    let alive = true
    const timer = setTimeout(async () => {
      setBackup(b => ({ ...b, state: b.state === 'saved' ? 'saved' : 'saving' }))
      const status = await pushServerBackup(library)
      if (alive) setBackup(status)
    }, BACKUP_DELAY)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [library])

  return { library, setLibrary, backup, restored }
}
