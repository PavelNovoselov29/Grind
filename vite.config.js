import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
// SINGLE_FILE=1 → sbalí celou appku do jednoho index.html (inline JS/CSS),
// aby fungovala i po dvojkliku (file://) jako samostatná desktopová appka.
// V tom režimu se PWA (service worker) VYPÍNÁ — z file:// nedává smysl.
//
// `--mode mobile` (vite build --mode mobile) → build pro Capacitor (Android/iOS).
// Capacitor obsluhuje appku z lokálního http serveru ve webview, takže:
//  - base musí být RELATIVNÍ (./), assety se načítají z balíčku appky,
//  - PWA service worker se VYPÍNÁ (ve webview zbytečný a plete caching),
//  - API URL se bere z `.env.mobile` (absolutní https na hostovaný backend —
//    same-origin režim tu NEfunguje, appka běží z capacitor://localhost).
export default defineConfig(({ mode }) => {
  const singleFile = process.env.SINGLE_FILE === '1'
  const mobile = mode === 'mobile'

  return {
  // Desktop (file://) i mobil (Capacitor webview) potřebují relativní cesty;
  // hostovaná PWA běží z rootu domény.
  base: singleFile || mobile ? './' : '/',
  plugins: [
    react(),
    ...(singleFile ? [viteSingleFile()] : []),
    ...(singleFile || mobile
      ? []
      : [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
            manifest: {
              name: 'Grind — Workout Tracker',
              short_name: 'Grind',
              description:
                'Train, log your lifts, track nutrition and level up your strength ranks.',
              lang: 'en',
              theme_color: '#080808',
              background_color: '#080808',
              display: 'standalone',
              orientation: 'portrait',
              scope: '/',
              start_url: '/',
              categories: ['health', 'fitness', 'lifestyle'],
              icons: [
                { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
                {
                  src: 'pwa-maskable-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'maskable',
                },
                {
                  src: 'pwa-maskable-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              // Precache statické buildové assety pro offline start.
              globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
              navigateFallback: 'index.html',
              // API cesty (server běží na stejném originu) NIKDY neobsluhovat z cache —
              // musí vždy jít na server, jinak by se vracel HTML místo JSON.
              navigateFallbackDenylist: [
                /^\/auth/,
                /^\/profile/,
                /^\/workouts/,
                /^\/lifts/,
                /^\/routines/,
                /^\/bodyweight/,
                /^\/measurements/,
                /^\/nutrition/,
                /^\/food/,
                /^\/health/,
              ],
            },
          }),
        ]),
  ],
  }
})
