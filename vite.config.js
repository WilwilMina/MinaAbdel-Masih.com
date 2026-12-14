/*
  Vite config — `npm run dev`, `npm run build`, `npm run preview`.
  React, plus one small plugin (below) that makes the chat endpoint work on
  the dev server, and the site's security headers on the preview server.
  Tests have their own config: vitest.config.js.
*/
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/*
  In production Vercel runs api/*.js as serverless functions, but `vite dev`
  knows nothing about them. This plugin mounts the same handler at the same
  path during development so `npm run dev` stays a single command — no
  `vercel dev` install, and no second copy of the logic to keep in sync.

  ssrLoadModule re-reads the handler per request, so edits to api/chat.js are
  picked up without restarting the server.
*/
function devApiPlugin(env) {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        // Vite's dev server doesn't load .env into process.env for us.
        // Assign only when a value actually exists: process.env coerces to
        // string, so `??= undefined` would store the literal "undefined" and
        // the handler would ask Google for a model called "undefined".
        for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
          if (env[name] && !process.env[name]) process.env[name] = env[name]
        }

        try {
          const mod = await server.ssrLoadModule('/api/chat.js')
          await mod.default(req, res)
        } catch (err) {
          server.ssrFixStacktrace(err)
          console.error('[dev-api] /api/chat failed:', err)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Dev API handler crashed — see terminal.' }))
        }
      })
    },
  }
}

/*
  `npm run preview` (and so the Playwright tests, which run against it) sends
  the same security headers Vercel does, read straight from vercel.json. A
  change that the Content-Security-Policy would block then fails here, on
  this computer, instead of on the live site.
*/
function siteHeaders() {
  const { headers = [] } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
  const everyPage = headers.find((block) => block.source === '/(.*)')
  return Object.fromEntries((everyPage?.headers ?? []).map(({ key, value }) => [key, value]))
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), devApiPlugin(env)],
    preview: { headers: siteHeaders() },
  }
})
