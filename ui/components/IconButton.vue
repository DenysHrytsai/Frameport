<script setup lang="ts">
defineProps<{ label: string; active?: boolean }>()
</script>

<!-- Square 24px button with a 16px icon, as in Figma's own panels. -->
<template>
  <button
    type="button"
    class="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-default disabled:opacity-40"
    :class="active ? 'bg-bg-secondary text-fg' : 'text-fg-secondary'"
    :title="label"
    :aria-label="label"
  >
    <slot />
  </button>
</template>
