import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

const STATIC_SPA_ROUTES = [
  'lakshman',
  'lakshman/storage',
  'karthik',
  'karthik/storage',
  'storage',
]

function spaSubpathFallback(): Plugin {
  return {
    name: 'spa-subpath-fallback',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist')
      const indexHtml = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexHtml)) return

      // GitHub Pages SPA fallback for unknown routes
      fs.copyFileSync(indexHtml, path.join(distDir, '404.html'))

      // Serve HTTP 200 directly for subpath workspaces and template storage
      for (const route of STATIC_SPA_ROUTES) {
        const routeDir = path.join(distDir, route)
        fs.mkdirSync(routeDir, { recursive: true })
        fs.copyFileSync(indexHtml, path.join(routeDir, 'index.html'))
      }
    },
  }
}

/**
 * Dev-server-only middleware so local `npm run dev` can use `.env`'s
 * GEMINI_API_KEY without ever bundling `.env` or exposing keys in `dist/`.
 */
function localGeminiDevProxy(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), '')
  const apiKey = (env.GEMINI_API_KEY || '').trim()
  const primaryModel = (env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
  const fallbackModel = 'gemini-2.5-flash-lite'

  return {
    name: 'local-gemini-dev-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__local_gemini/health', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end()
          return
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            ok: true,
            configured: Boolean(apiKey),
            model: primaryModel,
            source: apiKey ? 'local-env' : null,
          })
        )
      })

      server.middlewares.use('/__local_gemini/generate', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        if (!apiKey) {
          res.statusCode = 501
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'GEMINI_API_KEY not set in local .env' }))
          return
        }

        let body = ''
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString()
        })
        req.on('end', async () => {
          try {
            const parsed = JSON.parse(body || '{}') as {
              systemPrompt?: string
              userPrompt?: string
              useSearch?: boolean
            }

            const modelsToTry =
              primaryModel === fallbackModel
                ? [primaryModel]
                : [primaryModel, fallbackModel]

            let lastStatus = 500
            let lastError = 'Gemini request failed'

            for (const model of modelsToTry) {
              const payload: Record<string, unknown> = {
                contents: [
                  { role: 'user', parts: [{ text: parsed.userPrompt || '' }] },
                ],
                generationConfig: { temperature: 0.4 },
              }
              if (parsed.systemPrompt) {
                payload.systemInstruction = {
                  parts: [{ text: parsed.systemPrompt }],
                }
              }
              if (parsed.useSearch) {
                payload.tools = [{ google_search: {} }]
              }

              const upstream = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey,
                  },
                  body: JSON.stringify(payload),
                }
              )

              if (upstream.ok) {
                const data = (await upstream.json()) as {
                  candidates?: Array<{
                    content?: { parts?: Array<{ text?: string }> }
                  }>
                }
                const text =
                  data.candidates?.[0]?.content?.parts
                    ?.map((p) => p.text || '')
                    .join('')
                    .trim() || ''
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ text, model }))
                return
              }

              lastStatus = upstream.status
              lastError = `Gemini returned HTTP ${upstream.status}`
              if (upstream.status !== 404 && upstream.status !== 400) {
                break
              }
            }

            res.statusCode = lastStatus
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: lastError }))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Local proxy error',
              })
            )
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), spaSubpathFallback(), localGeminiDevProxy(mode)],
  base: process.env.GITHUB_ACTIONS ? '/ColdEmailMax/' : '/',
}))
