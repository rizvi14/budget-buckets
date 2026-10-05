import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import backupPlugin from './scripts/backupPlugin.js'

const backupDir = process.env.BUDGET_BUCKETS_BACKUP_DIR || fileURLToPath(new URL('./backups', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss(), backupPlugin({ dir: backupDir })],
  // Fixed port: browser storage is per-origin, so a port that drifts (5173 is often
  // taken by other Vite apps) would open an empty library.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  test: {
    environment: 'node',
  },
})
