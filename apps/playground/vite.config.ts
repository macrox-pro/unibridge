import react from '@vitejs/plugin-react'
import { unibridge } from '@unibridge/core/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Local / CI variant builds keep base `/`. GitHub Pages uses UNIBRIDGE_PLAYGROUND_BASE
// (`/unibridge/playground/`) so assets, the SW, and the web manifest stay under that path.
const base = process.env.UNIBRIDGE_PLAYGROUND_BASE ?? '/'
const pagesBuild = Boolean(process.env.UNIBRIDGE_PLAYGROUND_BASE)

// `vite build --mode telegram` keeps only Telegram; the default keeps every platform.
export default defineConfig({
  base,
  build: {
    // Pages outDir is repo `site/playground` (outside apps/playground); allow clearing it.
    emptyOutDir: pagesBuild,
  },
  // Tuna / other HTTPS tunnels rewrite Host; allow any host for local verification.
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  plugins: [
    react(),
    unibridge(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon-32x32.png', 'favicon-64x64.png', 'apple-touch-icon.png', 'icon-128.png'],
      devOptions: { enabled: false },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: 'UNIBRIDGE playground',
        short_name: 'UNIBRIDGE',
        description: 'Verification console for Telegram, VK, OK, MAX, and the browser.',
        display: 'standalone',
        // Relative to the manifest URL so icons stay under Vite `base` on Pages.
        start_url: './',
        scope: './',
        theme_color: '#000000',
        background_color: '#000000',
        icons: [
          {
            src: './pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: './pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: './pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
