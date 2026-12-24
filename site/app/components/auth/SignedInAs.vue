<!-- Which account this is: the photo and the email. -->
<script setup lang="ts">
import type { User } from '#auth-utils'

defineProps<{ user: User }>()
</script>

<template>
  <p class="flex items-center gap-3 text-base">
    <UserAvatar :user="user" class="size-11 text-lg" />
    <span class="min-w-0">
      <span class="block text-ink-muted">Signed in as</span>
      <span class="block truncate font-medium text-zinc-950">{{ user.email }}</span>
    </span>
  </p>
</template>
