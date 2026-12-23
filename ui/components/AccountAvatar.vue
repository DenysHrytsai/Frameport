<script setup lang="ts">
import { computed } from 'vue'
import type { Account } from '../../src/core/messages.ts'

const { account } = defineProps<{ account: Account }>()
const initials = computed(() =>
  account.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase(),
)
</script>

<!-- The account photo, or the initials when it has none. The size comes from the caller. -->
<template>
  <span class="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-fg-brand" aria-hidden="true">
    <img v-if="account.avatar" :src="account.avatar" alt="" class="size-full object-cover" />
    <template v-else>{{ initials }}</template>
  </span>
</template>
