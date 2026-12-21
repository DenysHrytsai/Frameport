<!-- The chip next to a project name: its warnings first, else the version once there are several. -->
<script setup lang="ts">
const props = defineProps<{ warnings: number; version: number }>()
const chip = computed(() =>
  props.warnings
    ? { label: count(props.warnings, 'warning'), class: 'bg-warning/12 text-warning' }
    : props.version > 1
      ? { label: `v${props.version}`, class: 'bg-ice-100 text-ice-800' }
      : { label: 'Saved', class: 'bg-success/12 text-success' },
)
</script>

<template>
  <span class="rounded-full px-[9px] py-[3px] text-xs font-medium" :class="chip.class">{{ chip.label }}</span>
</template>
