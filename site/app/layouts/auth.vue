<!-- Sign in and the pages right after it: one screen without the menu, only the way back. -->
<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
</script>

<template>
  <div class="relative min-h-dvh bg-white">
    <NuxtLink
      to="/"
      class="absolute top-8 right-10 z-10 flex h-11 items-center gap-2 text-base font-medium text-zinc-950 underline-offset-4 hover:underline max-lg:top-3 max-lg:right-5"
    >
      <ArrowLeft class="size-5" aria-hidden="true" />
      Back to home
    </NuxtLink>
    <main><slot /></main>
  </div>
</template>
