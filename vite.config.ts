import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

interface SplashSize { width: number; height: number; ratio: number; landscape?: boolean }

/** Links the iOS launch images drawn by scripts/generate-splash.mjs, one per screen size and colour scheme. */
function appleSplashScreens(base: string): Plugin {
  const sizes: SplashSize[] = JSON.parse(readFileSync(new URL('./scripts/splash-sizes.json', import.meta.url), 'utf8'))
  return {
    name: 'apple-splash-screens',
    transformIndexHtml: () => sizes.flatMap((s) => (s.landscape ? ['portrait', 'landscape'] as const : ['portrait'] as const).flatMap((orientation) =>
      (['light', 'dark'] as const).map((theme) => {
        // device-width and device-height are those of the portrait screen in either orientation.
        const [w, h] = orientation === 'portrait' ? [s.width, s.height] : [s.height, s.width]
        return {
          tag: 'link',
          injectTo: 'head' as const,
          attrs: {
            rel: 'apple-touch-startup-image',
            media: `screen and (device-width: ${s.width}px) and (device-height: ${s.height}px) and (-webkit-device-pixel-ratio: ${s.ratio}) and (orientation: ${orientation}) and (prefers-color-scheme: ${theme})`,
            // ?v: a new address, so caches holding the old launch images (icon on the old colours) fetch these.
            href: `${base}splash/apple-splash-${theme}-${w * s.ratio}x${h * s.ratio}.png?v=2`,
          },
        }
      }))),
  }
}

export default defineConfig(({ command, isPreview }) => {
  // GitHub Pages serves the site under /learn-chinese/ (and `vite preview` the same way); Vercel (VERCEL=1) serves it from the root.
  const base = process.env.VERCEL ? '/' : command === 'build' || isPreview ? '/learn-chinese/' : '/'
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      appleSplashScreens(base),
      VitePWA({
        // A new version waits until the learner taps "Reload", so nothing changes in the middle of a lesson.
        registerType: 'prompt',
        // Manifest icons and every .svg are added on their own; this is the one icon iOS asks for besides them.
        includeAssets: ['apple-touch-icon.png'],
        manifest: {
          name: 'Baobao · Learn Chinese',
          short_name: 'Baobao',
          description: 'Learn Chinese from zero: pronunciation, vocabulary and HSK lessons.',
          lang: 'en',
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'portrait',
          // Android builds its splash screen from these colours and the 512px icon.
          background_color: '#ffffff',
          theme_color: '#ffffff',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Keep the app shell offline. The Chinese font comes in ~100 slices (about 13 MB),
          // so those are cached only as pages use them, and so are the iOS splash images.
          globPatterns: ['**/*.{js,css,html,svg,ico}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          // BrowserRouter: any address such as /lesson/hsk1-01 opens the app offline.
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Interface sounds, kept once heard, for offline.
              urlPattern: ({ url }) => /\/sounds\/\w+\.wav$/.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'sounds', expiration: { maxEntries: 40 }, cacheableResponse: { statuses: [200] } },
            },
            {
              urlPattern: ({ request }) => request.destination === 'font',
              handler: 'CacheFirst',
              options: { cacheName: 'fonts', expiration: { maxEntries: 300, maxAgeSeconds: 365 * 24 * 3600 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // Stroke outlines for the writing practice, loaded from jsDelivr by hanzi-writer.
              urlPattern: ({ url }) => url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/hanzi-writer-data'),
              handler: 'CacheFirst',
              options: { cacheName: 'hanzi-strokes', expiration: { maxEntries: 3000, maxAgeSeconds: 365 * 24 * 3600 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              urlPattern: ({ url }) => url.pathname.includes('/splash/'),
              handler: 'CacheFirst',
              options: { cacheName: 'splash', expiration: { maxEntries: 60 } },
            },
          ],
        },
      }),
    ],
    // The libraries and the word lists change seldom: in files of their own, a new version doesn't download them again.
    build: { rollupOptions: { output: { manualChunks: (id) =>
      /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run|framer-motion|motion-dom|motion-utils|dexie|dexie-react-hooks|zustand|ts-fsrs)\//.test(id) ? 'vendor'
        : id.includes('/src/data/vocabulary/') ? 'words' : undefined } } },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  }
})
