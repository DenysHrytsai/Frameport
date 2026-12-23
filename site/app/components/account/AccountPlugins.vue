<!-- The Figma plugins signed in to this account: one row for each Connect. -->
<script setup lang="ts">
defineProps<{ plugins: { id: string; createdAt: string; usedAt: string | null }[] }>()
const emit = defineEmits<{ disconnect: [id: string] }>()
</script>

<template>
  <section class="flex min-h-64 flex-col justify-between gap-8 rounded-card bg-zinc-950 p-9">
    <h2 class="text-card text-white">Plugins that save here.</h2>
    <p v-if="!plugins.length" class="text-[15px] leading-[22px] text-zinc-400">None yet. Open Frameport in Figma and press Sign in.</p>
    <ul v-else class="flex flex-col gap-2">
      <li v-for="p in plugins" :key="p.id" class="flex items-center gap-3 rounded-tile bg-zinc-900 px-3.5 py-2.5">
        <LogoMark class="size-[18px] shrink-0 text-ice-300" />
        <p class="flex min-w-0 flex-1 items-baseline gap-3">
          <span class="text-sm font-medium text-white">{{ p.usedAt ? `Saved ${ago(p.usedAt)}` : 'Nothing saved yet' }}</span>
          <span class="truncate font-mono text-xs text-zinc-400">connected {{ ago(p.createdAt) }}</span>
        </p>
        <button type="button" class="text-[13px] font-medium text-ice-300 hover:text-white hover:underline" @click="emit('disconnect', p.id)">Disconnect</button>
      </li>
    </ul>
  </section>
</template>
