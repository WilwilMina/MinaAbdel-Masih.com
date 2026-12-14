/*
  Playwright config — `npm run test:e2e`. Opt-in, never part of `npm test`.

  Runs a handful of smoke tests in real Chromium against the production
  build (`vite preview`), so they see what a visitor sees. One worker and
  one browser keep it light.

  Note `vite preview` does not serve /api/chat — the dev API plugin only
  runs under `npm run dev`. The smoke tests stay on the canned chat answers
  and never submit the contact form, so nothing here reaches Gemini or the
  Google Sheet.
*/
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // On this computer an already-running preview is reused (faster). Stop
    // it first after changing the code, or the tests see the old build.
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
