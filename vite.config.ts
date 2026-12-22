import { defineConfig, type Plugin } from 'vite'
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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), spaSubpathFallback()],
  base: process.env.GITHUB_ACTIONS ? '/ColdEmailMax/' : '/',
})
