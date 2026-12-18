/// <reference types="vitest" />
import { createHash } from 'node:crypto'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

function gitShortSha() {
  const fromEnv =
    process.env.VITE_GIT_SHA ||
    process.env.GITHUB_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.CF_PAGES_COMMIT_SHA ||
    process.env.COMMIT_REF
  if (fromEnv) return fromEnv.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'dev'
  }
}

// Build-only Content-Security-Policy injected as a <meta> tag. Vercel also adds X-Frame-Options
// and security headers via vercel.json, while 'wasm-unsafe-eval' keeps the Stockfish WASM worker
// compiling cleanly.
function cspPlugin() {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
        )
        const csp = [
          "default-src 'self'",
          `script-src 'self' 'wasm-unsafe-eval' ${hashes.join(' ')}`.trimEnd(),
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data:",
          "connect-src 'self' http://localhost:11434 http://127.0.0.1:11434 https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com",
          "worker-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
        ].join('; ')
        return {
          html,
          tags: [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
              injectTo: 'head-prepend',
            },
          ],
        }
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: process.env.BASE_PATH || '/',
    define: {
      'import.meta.env.VITE_COACH_VERCEL_API': JSON.stringify(env.VITE_COACH_VERCEL_API ?? ''),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
      'import.meta.env.VITE_GIT_SHA': JSON.stringify(gitShortSha()),
      'import.meta.env.VITE_BUILD_TIME': JSON.stringify(new Date().toISOString()),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
            chess: ['chess.js', 'react-chessboard'],
          },
        },
      },
    },
    plugins: [react(), cspPlugin()],
    test: {
      globals: true,
      environment: 'node',
      environmentMatchGlobs: [['**/*.test.jsx', 'jsdom']],
      setupFiles: './src/test/setup.js',
      css: false,
      pool: 'forks',
      poolOptions: { forks: { singleFork: true } },
    },
  }
})
