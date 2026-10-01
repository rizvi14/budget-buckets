import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Fixed port: autosave lives in localStorage, which is per-origin, so a port that
  // drifts (5173 is often taken by other Vite apps) would look like lost progress.
  server: { port: 5180, strictPort: true },
  test: {
    environment: 'node',
  },
})
