<!-- The Figma plugins signed in to this account: one row for each Connect. -->
<script setup lang="ts">
defineProps<{ plugins: { id: string; createdAt: string; usedAt: string | null }[] }>()
const emit = defineEmits<{ disconnect: [id: string] }>()
</script>

<template>
  <AccountSection title="Plugins in Figma" text="Each one signed in here saves its exports to My projects.">
    <p v-if="!plugins.length" class="border-y-2 border-zinc-950 py-6 text-card text-balance text-zinc-950">None yet. Open Frameport in Figma and press Sign in.</p>
    <ul v-else class="border-b-2 border-zinc-950">
      <li v-for="p in plugins" :key="p.id" class="flex gap-x-5 gap-y-5 border-t border-line py-6 first:border-t-2 first:border-zinc-950 max-sm:flex-col sm:items-center">
        <div class="flex min-w-0 flex-1 items-center gap-5">
          <span class="flex size-14 shrink-0 items-center justify-center bg-zinc-950 text-ice-300"><LogoMark class="size-6" /></span>
          <div class="min-w-0">
            <h3 class="text-card text-zinc-950">{{ p.usedAt ? `Saved ${ago(p.usedAt)}` : 'Nothing saved yet' }}</h3>
            <p class="text-base text-ink-muted">Signed in {{ ago(p.createdAt) }}</p>
          </div>
        </div>
        <UiButton size="sm" class="justify-center" @click="emit('disconnect', p.id)">Disconnect</UiButton>
      </li>
    </ul>
  </AccountSection>
</template>
