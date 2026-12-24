<!-- A part of the Account page: what it is on the left, its rows or button on the right. -->
<script setup lang="ts">
defineProps<{ title: string; text: string }>()
</script>

<template>
  <section class="grid gap-x-10 gap-y-8 lg:grid-cols-2">
    <div class="max-w-[560px]">
      <h2 class="text-[clamp(40px,4.4vw,72px)] leading-[0.95] font-medium tracking-[-0.05em] text-balance text-zinc-950">{{ title }}</h2>
      <p class="mt-5 text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">{{ text }}</p>
    </div>
    <div class="min-w-0"><slot /></div>
  </section>
</template>
