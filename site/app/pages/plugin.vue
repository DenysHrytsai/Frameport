<!-- Opened by Sign in in the Figma plugin, with a one-time key. Connect gives the plugin
     a token for this account; the plugin picks it up on its own and this page brings Figma back. -->
<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'

definePageMeta({ layout: 'auth', middleware: 'auth' })
useSeoMeta({ title: 'Connect the plugin — Frameport' })

const { user } = useUserSession()
const route = useRoute()
const key = route.query.key
const inApp = route.query.app === '1' // the plugin runs in Figma's desktop app, not in a browser tab
const valid = typeof key === 'string' && /^[0-9a-f]{64}$/.test(key)
const state = ref<'ready' | 'busy' | 'done' | 'failed'>(valid ? 'ready' : 'failed')

const WORDS = {
  ready: { title: ['Connect', 'plugin'], code: ['POST', '/plugin'] },
  busy: { title: ['Connect', 'plugin'], code: ['POST', '/plugin'] },
  done: { title: ['All', 'set'], code: ['200', 'OK'] },
  failed: { title: ['Dead', 'link'], code: ['Error', '404'] },
}
const LEAD = 'mt-6 text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950'
const BUTTON = 'flex h-16 items-center justify-center gap-3 rounded-full px-6 transition-colors duration-200'
const MAIN = `${BUTTON} bg-zinc-950 text-white hover:bg-ice-300 hover:text-zinc-950 disabled:opacity-60`
const QUIET = `${BUTTON} bg-zinc-100 text-zinc-950 hover:bg-ice-200`

async function connect() {
  state.value = 'busy'
  try {
    await $fetch('/api/plugin/connect', { method: 'POST', body: { key } })
    state.value = 'done'
    if (inApp)
      window.location.href = 'figma://' // the browser asks whether to open Figma
    else window.close() // the plugin opened this tab next to Figma's; a browser that refuses leaves the page open
  } catch {
    state.value = 'failed'
  }
}
</script>

<template>
  <AuthScreen v-if="user" v-bind="WORDS[state]">
    <SignedInAs :user="user" />

    <template v-if="state === 'done'">
      <p :class="LEAD" role="status">The plugin is connected. {{ inApp ? 'Your browser asks to open Figma: allow it and start exporting.' : 'Go back to the tab with Figma and start exporting.' }}</p>
      <div class="mt-8 flex flex-col gap-3 text-lg font-medium">
        <a v-if="inApp" href="figma://" :class="MAIN">
          Back to Figma
          <ArrowRight class="size-5" aria-hidden="true" />
        </a>
        <NuxtLink to="/projects" :class="QUIET">Go to My projects</NuxtLink>
      </div>
    </template>

    <p v-else-if="state === 'failed'" :class="LEAD" role="alert">This link didn’t work. Press Sign in in the Frameport plugin again: it opens a new link.</p>

    <template v-else>
      <p :class="LEAD">Connect the Figma plugin to this account. It will save your exports to My projects.</p>
      <div class="mt-8 flex flex-col gap-3 text-lg font-medium">
        <button type="button" :disabled="state === 'busy'" :class="MAIN" @click="connect">Connect</button>
        <NuxtLink :to="{ path: '/sign-in', query: { next: route.fullPath } }" :class="QUIET">Use another account</NuxtLink>
      </div>
      <p class="mt-8 text-base text-ink-muted">
        Connect only if you just pressed Sign in in the plugin yourself. Someone else’s link would give their plugin your account.
      </p>
    </template>
  </AuthScreen>
</template>
