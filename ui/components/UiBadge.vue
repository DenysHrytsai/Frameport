<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'neutral' | 'strong' | 'success' | 'warning' | 'danger' }>(), { tone: 'neutral' })

const TONES = {
  neutral: 'bg-hover text-fg-secondary',
  strong: 'bg-hover text-fg',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  danger: 'bg-danger/12 text-danger',
}
</script>

<template>
  <span class="inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-[7px] text-caption font-medium whitespace-nowrap" :class="TONES[tone]">
    <slot />
  </span>
</template>
