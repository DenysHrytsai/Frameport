<script setup lang="ts">
defineProps<{ label: string }>()
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="on"
    :aria-label="label"
    class="relative h-[18px] w-8 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    :class="on ? 'bg-brand' : 'bg-line-strong'"
    @click="on = !on"
  >
    <span class="absolute top-0.5 left-0.5 size-3.5 rounded-full bg-white shadow-sm transition-transform" :class="{ 'translate-x-3.5': on }" />
  </button>
</template>
