import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/fonts', 'nuxt-auth-utils'],
  // Filled from NUXT_OAUTH_FIGMA_* (see .env.example); nuxt-auth-utils has no Figma provider of its own.
  runtimeConfig: { oauth: { figma: { clientId: '', clientSecret: '' } } },
  // Components are named after their file only (components/home/HomeHero.vue → HomeHero).
  components: [{ path: '~/components', pathPrefix: false }],
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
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
