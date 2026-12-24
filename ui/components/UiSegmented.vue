<script setup lang="ts" generic="T extends string | number">
import type { Component } from 'vue'

// Segmented control: Code / Preview, device widths. An option without a label shows only its icon.
defineProps<{ options: { value: T; label?: string; title?: string; icon: Component }[] }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <div class="flex shrink-0 gap-0.5 rounded-full bg-inset p-[3px]" role="group">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="flex h-[26px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-small font-medium transition-colors focus-visible:outline-2 focus-visible:outline-focus [&_svg]:size-4"
      :class="value === o.value ? 'bg-surface text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'"
      :aria-pressed="value === o.value"
      :title="o.title ?? o.label"
      :aria-label="o.label ? undefined : o.title"
      @click="value = o.value"
    >
      <component :is="o.icon" aria-hidden="true" />
      <span v-if="o.label">{{ o.label }}</span>
    </button>
  </div>
</template>
