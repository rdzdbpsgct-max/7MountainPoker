/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const basePath = process.env.VITE_BASE_PATH || '/'
// Exclude only isolated dynamic imports, never a shared static dependency.
// PDF export uses text, tables and images, not jsPDF's HTML or SVG renderers.
const onlineOnly = new Set<string>()
let monitoringEnabled = false

/**
 * Emits audio-index.json ({ version, de: [...], en: [...] }) listing all voice MP3s.
 * MP3s are not precached (that doubled the install size); the app warms the cache
 * for the active language only (src/domain/voiceCache.ts).
 */
function audioIndexPlugin(): Plugin {
  const listMp3 = (dir: string, root: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) return listMp3(full, root)
      return name.endsWith('.mp3') ? [relative(root, full).split('\\').join('/')] : []
    }).sort()
  return {
    name: 'audio-index',
    apply: 'build',
    generateBundle() {
      const index: Record<string, unknown> = {}
      const hash = createHash('sha256')
      for (const lang of ['de', 'en']) {
        const root = join(process.cwd(), 'public', 'audio', lang)
        const files = listMp3(root, root)
        index[lang] = files
        // Content version: changes only when voice files are added, removed or re-recorded
        for (const f of files) hash.update(`${lang}/${f}:`).update(readFileSync(join(root, f)))
      }
      index.version = hash.digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'audio-index.json', source: JSON.stringify(index) })
    },
  }
}

export default defineConfig({
  base: basePath,
  define: {
    'import.meta.env.VITE_DEPLOY_ENV': JSON.stringify(process.env.VITE_DEPLOY_ENV ?? process.env.VERCEL_ENV ?? 'local'),
    'import.meta.env.VITE_VERCEL_HOST': JSON.stringify(process.env.VERCEL === '1'),
    'import.meta.env.VITE_RELEASE': JSON.stringify(process.env.VITE_RELEASE ?? process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.npm_package_version),
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '0.0.0'),
  },
  build: {
    // Support older iPads (iPadOS 15+) — Vite 8 defaults to newer Safari
    target: ['es2020', 'safari14'],
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // These small modules are always needed on first paint. Keep them in
          // one request even when the TV, guest and host load as separate entries.
          if (id.includes('/src/theme/') || id.includes('/src/i18n/')
            || id.endsWith('/src/components/BrandLogo.tsx') || id.endsWith('/src/components/AppIcon.tsx')) {
            return 'shared-ui';
          }
          if (!id.includes('node_modules')) return;
          if (id.includes('/node_modules/react/')
            || id.includes('/node_modules/react-dom/')
            || id.includes('/node_modules/scheduler/')) {
            return 'vendor-react';
          }

          // Sentry is only imported dynamically (initSentry, ErrorBoundary) — Rollup keeps it in async chunks.

          if (id.includes('/node_modules/@vercel/analytics/')
            || id.includes('/node_modules/@vercel/speed-insights/')) {
            return 'vendor-vercel';
          }
          if (id.includes('/node_modules/peerjs/')) return 'vendor-peerjs';
          if (id.includes('/node_modules/qrcode.react/')) return 'vendor-qrcode';
          if (id.includes('/node_modules/idb/')) return 'vendor-idb';
          if (id.includes('/node_modules/html-to-image/')) return 'vendor-screenshot';
          // NOTE: jspdf/jspdf-autotable are NOT listed here intentionally.
          // They are only dynamically imported in pdfExport.ts, so Rollup naturally
          // places them in an async chunk loaded only when the user clicks "Export PDF".
          // Forcing them into a manualChunk caused Rollup to place the __vitePreload
          // helper in the same chunk, making all 47 components eagerly load 419 KB.
        },
      },
    },
  },
  plugins: [
    react(),
    // React Compiler via Babel (plugin-react 6 no longer takes a babel option)
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    audioIndexPlugin(),
    {
      name: 'offline-index',
      apply: 'build',
      configResolved(config) {
        monitoringEnabled = config.env.VITE_MONITORING === 'true'
      },
      enforce: 'post',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          onlineOnly.clear()
          const staticImports = new Set(Object.values(bundle).flatMap(chunk => chunk.type === 'chunk' ? chunk.imports : []))
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk' || chunk.isEntry || staticImports.has(chunk.fileName)) continue
            const renderer = chunk.moduleIds.some(id => /\/node_modules\/(?:html2canvas|canvg|dompurify)\//.test(id))
            const monitoring = chunk.moduleIds.some(id => /\/node_modules\/(?:@sentry|@vercel)\//.test(id))
            // PeerJS requires online signalling. Local TV uses BroadcastChannel.
            const pairing = chunk.moduleIds.some(id => id.includes('/node_modules/peerjs/'))
            if (renderer || pairing || (monitoring && !monitoringEnabled)) onlineOnly.add(chunk.fileName)
          }
          const files = Object.keys(bundle).filter(f => /\.(js|css)$/.test(f) && !onlineOnly.has(f)).sort()
          this.emitFile({ type: 'asset', fileName: 'offline-index.json', source: JSON.stringify({ files }) })
        },
      },
    },
    VitePWA({
      registerType: 'prompt',
      // Workbox globPatterns already cover all favicons and manifest icons.
      includeManifestIcons: false,
      manifest: {
        name: '7Mountain Poker - Tournament Timer',
        short_name: '7Mountain Poker',
        description: 'Poker-Timer und Spielabende ohne Geld · Poker tournament timer and game night planner',
        theme_color: '#080e18',
        background_color: '#080e18',
        display: 'standalone',
        orientation: 'any',
        start_url: basePath,
        scope: basePath,
        categories: ['games', 'utilities'],
        shortcuts: [
          {
            name: 'Neues Turnier / New Tournament',
            short_name: 'Start',
            url: basePath,
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // First installs must serve lazy views offline in the current tab.
        // Updates still wait for the user to accept them or close the app.
        clientsClaim: true,
        // Voice MP3s are cached per language at runtime (see voiceCache.ts), not precached.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}', 'fonts/*-OFL.txt', 'audio-index.json', 'offline-index.json'],
        manifestTransforms: [async entries => ({
          manifest: entries.filter(entry => !onlineOnly.has(entry.url)),
          warnings: [],
        })],
        runtimeCaching: [
          {
            urlPattern: /\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-cache',
              expiration: {
                maxEntries: 800,
                maxAgeSeconds: 365 * 24 * 60 * 60, // voice files rarely change
              },
            },
          },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    // Keep Playwright specs and worktrees out of Vitest to avoid cross-runner collisions.
    exclude: ['tests/e2e/**', 'e2e/**', 'node_modules/**', 'dist/**', '.worktrees/**'],
  },
})
