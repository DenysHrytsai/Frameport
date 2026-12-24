<script setup lang="ts">
defineProps<{ label: string; active?: boolean }>()
</script>

<!-- Round 32px button with a 16px icon. -->
<template>
  <button
    type="button"
    class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default disabled:opacity-40 [&_svg]:size-4"
    :class="active ? 'bg-hover text-fg' : 'text-fg-secondary'"
    :title="label"
    :aria-label="label"
  >
    <slot />
  </button>
</template>
