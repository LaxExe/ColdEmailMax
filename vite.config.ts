import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

function spaSubpathFallback(): Plugin {
  return {
    name: 'spa-subpath-fallback',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist')
      const indexHtml = path.join(distDir, 'index.html')
      if (!fs.existsSync(indexHtml)) return

      // GitHub Pages SPA fallback for unknown routes
      fs.copyFileSync(indexHtml, path.join(distDir, '404.html'))

      // Serve HTTP 200 directly for /ColdEmailMax/lakshman
      const lakshmanDir = path.join(distDir, 'lakshman')
      fs.mkdirSync(lakshmanDir, { recursive: true })
      fs.copyFileSync(indexHtml, path.join(lakshmanDir, 'index.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), spaSubpathFallback()],
  base: process.env.GITHUB_ACTIONS ? '/ColdEmailMax/' : '/',
})
