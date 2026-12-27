import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'SpendWise',
        short_name: 'SpendWise',
        description: 'Personal Expense Tracker',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        theme_color: '#7c3aed',
        background_color: '#f8fafc',
        icons: [
          { src: '/icons/spendwise-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/spendwise-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/spendwise-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache build assets only. Never add a runtime cache for Supabase requests.
        globPatterns: ['index.html', 'assets/**/*.{js,css,svg,png,webp,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackAllowlist: [
          /^\/(?:login|signup|privacy|forgot-password|reset-password|transactions|budgets|analytics|goals|settings)?\/?(?:\?|$)/,
        ],
      },
    }),
  ],
})
