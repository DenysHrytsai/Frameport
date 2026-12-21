<!-- Sign in with the account people already have: Figma first, then GitHub or Google.
     The buttons are plain links: each one leaves the site for the provider and comes back
     through the matching /auth/* server route. -->
<script setup lang="ts">
import { Github, Lock } from 'lucide-vue-next'

definePageMeta({ layout: 'auth' })
useSeoMeta({ title: 'Sign in — Frameport' })

const route = useRoute()
const failed = route.query.error !== undefined
// Where to go after signing in: kept in a cookie, because the provider's round trip drops the query.
const next = safeNext(route.query.next)
if (next) useCookie('next', { maxAge: 600, sameSite: 'lax' }).value = next
const BUTTON = 'flex h-12 items-center justify-center gap-2.5 rounded-full px-5 transition-colors duration-200'
const OUTLINED = `${BUTTON} border border-line bg-surface text-ice-800 hover:bg-ice-50`
</script>

<template>
  <section class="mt-28 mb-16 flex w-[440px] flex-col gap-7 rounded-card border border-line bg-surface p-10 shadow-card">
    <div class="flex flex-col gap-2.5">
      <h1 class="text-[32px] leading-[38px] font-medium tracking-[-0.02em] text-ice-950">Sign in to Frameport</h1>
      <p class="text-[15px] leading-[22px] text-ink-muted">
        Use the account you already have in Figma, or GitHub or Google. Saved exports show up in My projects.
      </p>
    </div>

    <p v-if="failed" role="alert" class="rounded-2xl border border-danger/30 px-4 py-3.5 text-[13px] leading-[19px] text-danger">
      Sign in didn’t finish. Try again, or pick another account.
    </p>

    <div class="flex flex-col gap-2.5 text-[15px] font-medium">
      <a href="/auth/figma" :class="BUTTON" class="bg-ice-800 text-ice-50 hover:bg-ice-700">
        <img src="/brand/figma.svg" alt="" width="12" height="18" />
        Continue with Figma
      </a>
      <a href="/auth/github" :class="OUTLINED">
        <Github class="size-[18px]" aria-hidden="true" />
        Continue with GitHub
      </a>
      <a href="/auth/google" :class="OUTLINED">
        <IconGoogle class="size-[18px]" />
        Continue with Google
      </a>
    </div>

    <p class="flex gap-3 rounded-2xl bg-ice-100 px-4 py-3.5 text-[13px] leading-[19px] text-ice-800">
      <Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      Exports stay on your computer. Only projects you save with Save to My projects are uploaded.
    </p>

    <p class="text-xs leading-[18px] text-ink-subtle">By continuing you accept the <NuxtLink to="/terms" class="underline hover:text-ice-950">Terms</NuxtLink> and the <NuxtLink to="/privacy" class="underline hover:text-ice-950">Privacy policy</NuxtLink>.</p>
  </section>
</template>

