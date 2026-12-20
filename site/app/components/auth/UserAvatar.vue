<!-- The account photo, or the first letter of the name when the account has none. -->
<script setup lang="ts">
import type { User } from '#auth-utils'

defineProps<{ user: User }>()
</script>

<template>
  <span class="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ice-100 font-semibold text-ice-800">
    <img v-if="user.avatar" :src="user.avatar" alt="" class="size-full object-cover" referrerpolicy="no-referrer" />
    <template v-else>{{ (user.name || user.email).charAt(0).toUpperCase() }}</template>
  </span>
</template>
