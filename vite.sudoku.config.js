import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { APP_DESCRIPTION, APP_NAME, APP_SHORT_NAME } from './apps/sudoku/brand.js'

// Builds the Sudoku room as an app of its own, from the same source as the academy. Everything it
// needs is precached, so after one visit it works with no connection at all.

const CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ')

const brandHtml = {
  name: 'brand-html',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html
      .replaceAll('%APP_NAME%', APP_NAME)
      .replaceAll('%APP_SHORT_NAME%', APP_SHORT_NAME)
      .replaceAll('%APP_DESCRIPTION%', APP_DESCRIPTION),
  },
}

const csp = {
  name: 'sudoku-csp',
  apply: 'build', // the dev server needs inline scripts for hot reload
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
}

export default defineConfig({
  root: fileURLToPath(new URL('./apps/sudoku', import.meta.url)),
  build: {
    outDir: fileURLToPath(new URL('./dist-sudoku', import.meta.url)),
    emptyOutDir: true,
  },
  plugins: [
    brandHtml,
    react(),
    csp,
    VitePWA({
      // A new version waits until the app is next closed, so it never reloads under a player.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: '/',
        name: APP_NAME,
        short_name: APP_SHORT_NAME,
        description: APP_DESCRIPTION,
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        categories: ['games', 'education'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
