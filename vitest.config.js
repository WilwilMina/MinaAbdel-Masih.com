/*
  Vitest config — `npm test`.

  Kept separate from vite.config.js on purpose: that file mounts the dev API
  plugin and reads .env.local, and tests should do neither. Nothing under
  tests/ ever calls the real Gemini endpoint.

  Tests live in tests/ rather than next to the components so src/ stays
  exactly "what ships", and so scripts/check-assets.mjs (which scans src/ for
  /images/ and /tech/ references) never trips over a made-up path in a
  fixture.

  maxWorkers is capped so a test run leaves the rest of the machine usable.
  A full run takes about half a minute, most of it starting jsdom for each
  file; files that need no page opt out with `// @vitest-environment node`.

  Coverage (`npm run test:coverage`) is a report, not a gate: no thresholds.
  The 3D canvas is left out because jsdom has no WebGL to run it in.
*/
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    setupFiles: ['./tests/setup.js'],
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}', 'api/**/*.js'],
      exclude: ['src/components/canvas/**', 'src/main.jsx'],
      reporter: ['text-summary', 'html'],
    },
  },
})
