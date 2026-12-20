<!-- Right after signing in: shows who is signed in and where to go next. Nothing opens on its
     own: the plugin's Figma Community page opens only from the button. -->
<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'

definePageMeta({ layout: 'auth', middleware: 'auth' })
useSeoMeta({ title: 'Signed in — Frameport' })

const { user } = useUserSession()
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

    <div class="flex flex-col items-center gap-3">
      <h1 class="text-[44px] leading-[50px] font-medium tracking-[-0.03em] text-ice-950">You’re signed in</h1>
      <p class="w-[480px] text-[17px] leading-[26px] text-ink-muted">
        Get Frameport from Figma Community: click Open in Figma there and the plugin is yours.
      </p>
    </div>

    <div class="flex items-center gap-5 text-[15px] font-medium">
      <a :href="PLUGIN_URL" class="flex h-11 items-center gap-2 rounded-full bg-ice-800 px-[22px] text-ice-50 transition-colors duration-200 hover:bg-ice-700">
        Open in Figma
        <ArrowRight class="size-4" aria-hidden="true" />
      </a>
      <NuxtLink to="/projects" class="text-ice-800 hover:text-ice-950">Go to My projects</NuxtLink>
    </div>
  </section>
</template>

