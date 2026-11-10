/*
  Vitest config — `npm test`.

  Kept separate from vite.config.js on purpose: that file mounts the dev API
  plugin and reads .env.local, and tests should do neither. Nothing under
  tests/ ever calls the real Gemini endpoint.

  Tests live in tests/ rather than next to the components so src/ stays
  exactly "what ships", and so scripts/check-assets.mjs (which scans src/ for
  /images/ references) never trips over a made-up path in a fixture.
*/
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    setupFiles: ['./tests/setup.js'],
  },
})
