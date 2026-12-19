import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { CACHE_NAMES } from './src/lib/cacheNames';
import { isParkFacilitiesRequest } from './src/pwa/isParkFacilitiesRequest';
import { isTripRequest } from './src/pwa/isTripRequest';

// Matches the light --bg token in src/styles/tokens.css.
const THEME_COLOR = '#f4f6fa';
const THIRTY_DAYS_IN_SECONDS = 30 * 24 * 60 * 60;
// The calendar chunk is named for src/lib/exportIcs.ts, which ExportMenu imports on demand.
const EXPORT_CALENDAR_GLOB = '**/assets/exportIcs-*.js';
const EXPORT_CALENDAR_URL = /\/assets\/exportIcs-[^/]+\.js$/;

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  build: {
    // Inlined as base64, the small Cyrillic subset would sit in the precached CSS.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  css: {
    devSourcemap: true,
    modules: {
      localsConvention: 'camelCaseOnly',
      ...(command === 'serve' && {
        generateScopedName: '[name]__[local]',
      }),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'icons/apple-touch-icon.png',
        'icons/favicon-dark-32.png',
        'icons/favicon-light-32.png',
        'icons/logo-light-96.png',
        'icons/logo-dark-96.png',
      ],
      manifest: {
        name: 'Trailblzrs',
        short_name: 'Trailblzrs',
        display: 'standalone',
        start_url: '/',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg}', '**/*-latin-[0-9]*.woff2'],
        globIgnores: [EXPORT_CALENDAR_GLOB],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: EXPORT_CALENDAR_URL,
            handler: 'CacheFirst',
            options: {
              cacheName: CACHE_NAMES.exportCalendar,
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/www\.nps\.gov\//,
            handler: 'CacheFirst',
            options: {
              cacheName: CACHE_NAMES.npsImages,
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: THIRTY_DAYS_IN_SECONDS,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: isTripRequest,
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: CACHE_NAMES.trips,
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 50 },
            },
          },
          {
            urlPattern: isParkFacilitiesRequest,
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: CACHE_NAMES.parkFacilities,
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 50 },
            },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
}));
