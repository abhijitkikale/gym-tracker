/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; font-src 'self'; connect-src 'self'; media-src 'self' blob:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"

// Build only: the dev server injects inline styles and an HMR client that this policy would block.
const cspPlugin = {
  name: 'gym-csp',
  apply: 'build' as const,
  transformIndexHtml: (html: string) =>
    html.replace('<head>', `<head>
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    cspPlugin,
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,jpeg,svg,ico,webp,webmanifest}'],
        navigateFallback: 'index.html',
        // Exercise drawings are fetched when first seen, then kept on the phone for offline use.
        runtimeCaching: [{ urlPattern: /\/art\/[^/]+\.txt$/, handler: 'CacheFirst' as const, options: { cacheName: 'exercise-art' } }],
      },
      manifest: {
        name: 'FITVYN',
        short_name: 'FITVYN',
        description: 'FITVYN: private fitness and vitality tracker. Works offline.',
        display: 'standalone',
        background_color: '#0a0a0d',
        theme_color: '#0a0a0d',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    testTimeout: 15000,
  },
})
