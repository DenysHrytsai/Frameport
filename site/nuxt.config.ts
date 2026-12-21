import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/fonts', 'nuxt-auth-utils', '@nuxt/content'],
  // Node's own SQLite instead of a native addon; code blocks are drawn by ProsePre, not Shiki.
  content: { experimental: { sqliteConnector: 'native' }, build: { markdown: { highlight: false } } },
  routeRules: { '/docs': { redirect: '/docs/install' } },
  // Filled from NUXT_DATABASE_URL and NUXT_OAUTH_FIGMA_* (see .env.example); nuxt-auth-utils has no
  // Figma provider of its own.
  runtimeConfig: { databaseUrl: '', oauth: { figma: { clientId: '', clientSecret: '' } } },
  // Components are named after their file only (components/home/HomeHero.vue → HomeHero).
  components: [{ path: '~/components', pathPrefix: false }],
  css: ['~/assets/css/main.css'],
  // The project preview is the plugin's own (ui/preview in the repo): the same code runs the saved
  // export in the browser here as in the plugin. A Vite alias only: the plugin's code is type-checked
  // by its own config (app/types/preview.d.ts describes what the site uses).
  vite: {
    plugins: [tailwindcss()],
    resolve: { alias: { '#preview': fileURLToPath(new URL('../ui/preview', import.meta.url)) } },
    server: { fs: { allow: ['..'] } },
  },
  // Page changes animate through the browser's View Transitions; without support they are instant.
  experimental: { viewTransition: true },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Frameport — Figma frames to a Nuxt site',
      meta: [{ name: 'description', content: 'A Figma plugin that turns your frames into a Nuxt + TypeScript + Tailwind project.' }],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
  fonts: {
    families: [
      { name: 'Geist', provider: 'google', weights: [400, 500, 600] },
      { name: 'Geist Mono', provider: 'google', weights: [400, 500] },
      { name: 'Schibsted Grotesk', provider: 'google', weights: [600] },
    ],
  },
  typescript: { strict: true },
})
