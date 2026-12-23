<!-- Opened by Sign in in the Figma plugin, with a one-time key. Connect gives the plugin
     a token for this account; the plugin picks it up on its own and this page brings Figma back. -->
<script setup lang="ts">
import { ArrowRight, Check, Lock } from 'lucide-vue-next'

definePageMeta({ layout: 'auth', middleware: 'auth' })
useSeoMeta({ title: 'Connect the plugin — Frameport' })

const { user } = useUserSession()
const route = useRoute()
const key = route.query.key
const inApp = route.query.app === '1' // the plugin runs in Figma's desktop app, not in a browser tab
const valid = typeof key === 'string' && /^[0-9a-f]{64}$/.test(key)
const state = ref<'ready' | 'busy' | 'done' | 'failed'>(valid ? 'ready' : 'failed')

async function connect() {
  state.value = 'busy'
  try {
    await $fetch('/api/plugin/connect', { method: 'POST', body: { key } })
    state.value = 'done'
    if (inApp) window.location.href = 'figma://' // the browser asks whether to open Figma
  } catch {
    state.value = 'failed'
  }
}
</script>

<template>
  <section v-if="user" class="mt-[162px] mb-16 flex flex-col items-center gap-8 text-center">
    <div class="flex items-center gap-4" aria-hidden="true">
      <span class="flex size-22 items-center justify-center rounded-3xl border border-line bg-surface shadow-card"><LogoMark class="size-10 text-ice-500" /></span>
      <img src="/brand/handoff-path.svg" alt="" width="66" height="10" />
      <span class="flex size-22 items-center justify-center rounded-3xl border border-line bg-surface shadow-card"><img src="/brand/figma.svg" alt="" width="24" height="36" /></span>
    </div>

    <p class="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-4 pl-1.5 text-sm">
      <UserAvatar :user="user" class="size-7 border border-line text-xs" />
      <span class="text-ink-muted">Signed in as</span>
      <span class="font-medium text-ice-950">{{ user.email }}</span>
    </p>

    <template v-if="state === 'done'">
      <div class="flex flex-col items-center gap-3" role="status">
        <h1 class="flex items-center gap-3 text-[44px] leading-[50px] font-medium tracking-[-0.03em] text-ice-950">
          <Check class="size-10 text-success" aria-hidden="true" />
          You’re all set
        </h1>
        <p class="w-[480px] text-[17px] leading-[26px] text-ink-muted">
          The plugin is connected to this account. Go back to {{ inApp ? 'Figma' : 'the tab with Figma' }} and start exporting.
        </p>
      </div>
      <div class="flex items-center gap-5 text-[15px] font-medium">
        <a v-if="inApp" href="figma://" class="flex h-11 items-center gap-2 rounded-full bg-ice-800 px-[22px] text-ice-50 transition-colors duration-200 hover:bg-ice-700">
          Back to Figma
          <ArrowRight class="size-4" aria-hidden="true" />
        </a>
        <NuxtLink to="/projects" class="text-ice-800 hover:text-ice-950">Go to My projects</NuxtLink>
      </div>
    </template>
    <div v-else-if="state === 'failed'" class="flex flex-col items-center gap-3" role="alert">
      <h1 class="text-[44px] leading-[50px] font-medium tracking-[-0.03em] text-ice-950">This link didn’t work</h1>
      <p class="w-[480px] text-[17px] leading-[26px] text-ink-muted">Press Sign in in the Frameport plugin again: it opens a new link.</p>
    </div>
    <template v-else>
      <div class="flex flex-col items-center gap-3">
        <h1 class="text-[44px] leading-[50px] font-medium tracking-[-0.03em] text-ice-950">Connect the Figma plugin</h1>
        <p class="w-[480px] text-[17px] leading-[26px] text-ink-muted">The plugin will save exports to My projects in this account.</p>
      </div>
      <button
        type="button"
        :disabled="state === 'busy'"
        class="flex h-11 items-center rounded-full bg-ice-800 px-[22px] text-[15px] font-medium text-ice-50 transition-colors duration-200 hover:bg-ice-700 disabled:opacity-60"
        @click="connect"
      >
        Connect
      </button>
      <NuxtLink :to="{ path: '/sign-in', query: { next: route.fullPath } }" class="-mt-3 text-sm text-ink-muted underline hover:text-ice-950">Use another account</NuxtLink>
      <p class="flex w-[440px] gap-3 rounded-2xl bg-ice-100 px-4 py-3.5 text-left text-[13px] leading-[19px] text-ice-800">
        <Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Connect only if you just pressed Sign in in the plugin yourself. Someone else’s link would give their plugin your account.
      </p>
    </template>
  </section>
</template>
