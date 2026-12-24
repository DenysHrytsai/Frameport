<!-- Sign in with the account people already have: Figma first, then GitHub or Google.
     The buttons are plain links: each one leaves the site for the provider and comes back
     through the matching /auth/* server route. -->
<script setup lang="ts">
import { Github } from 'lucide-vue-next'

definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Sign in — Frameport' })

const route = useRoute()
const failed = route.query.error !== undefined
// Where to go after signing in: kept in a cookie, because the provider's round trip drops the query.
const next = safeNext(route.query.next)
const kept = useCookie('next', { maxAge: 600, sameSite: 'lax' })
if (next) kept.value = next
// Opened by the plugin: after a failed try only the cookie remembers it.
const fromPlugin = kept.value?.startsWith('/plugin')
const BUTTON = 'flex h-16 items-center justify-center gap-3 rounded-full px-6 transition-colors duration-200'
const QUIET = `${BUTTON} bg-zinc-100 text-zinc-950 hover:bg-ice-200`
</script>

<template>
  <AuthScreen :title="['Sign', 'in']" :code="['/sign', '-in']">
    <p class="text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">
      <template v-if="fromPlugin">Sign in to connect the Figma plugin. Then we take you back to Figma.</template>
      <template v-else>Use the account you already have. Your saved exports show up in My projects.</template>
    </p>

    <p v-if="failed" role="alert" class="mt-6 rounded-2xl border-2 border-danger px-5 py-4 text-base text-danger">
      Sign in didn’t finish. Try again, or pick another account.
    </p>

    <div class="mt-8 flex flex-col gap-3 text-lg font-medium">
      <a href="/auth/figma" :class="BUTTON" class="bg-zinc-950 text-white hover:bg-ice-300 hover:text-zinc-950">
        <img src="/brand/figma.svg" alt="" width="14" height="21" />
        Continue with Figma
      </a>
      <a href="/auth/github" :class="QUIET">
        <Github class="size-5" aria-hidden="true" />
        Continue with GitHub
      </a>
      <a href="/auth/google" :class="QUIET">
        <IconGoogle class="size-5" />
        Continue with Google
      </a>
    </div>

    <p class="mt-8 text-base text-ink-muted">
      Exports stay on your computer. Only projects you save with Save to My projects are uploaded. By continuing you accept the
      <NuxtLink to="/terms" class="font-medium text-zinc-950 underline underline-offset-4">Terms</NuxtLink> and the
      <NuxtLink to="/privacy" class="font-medium text-zinc-950 underline underline-offset-4">Privacy policy</NuxtLink>.
    </p>
  </AuthScreen>
</template>
