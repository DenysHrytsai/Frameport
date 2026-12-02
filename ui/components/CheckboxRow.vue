<script setup lang="ts">
import { Check } from 'lucide-vue-next'

// A setting with a title and a hint. The box follows the design: outlined 14px, brand-filled when on.
defineProps<{ title: string; hint: string }>()
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="flex cursor-pointer gap-2 px-4 pb-2.5">
    <span class="relative mt-px flex size-3.5 shrink-0">
      <input
        v-model="checked"
        type="checkbox"
        class="peer size-3.5 cursor-pointer appearance-none rounded-[3px] border border-fg-tertiary checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
      />
      <Check class="pointer-events-none absolute inset-0 hidden size-3.5 p-px text-on-brand peer-checked:block" :stroke-width="2.5" />
    </span>
    <span>
      <span class="block font-medium">{{ title }}</span>
      <span class="block text-fg-secondary">{{ hint }}</span>
    </span>
  </label>
</template>
