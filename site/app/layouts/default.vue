<script setup lang="ts">
const route = useRoute()
const footer = computed(() => !/^\/(projects|account)/.test(route.path))
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-white">
    <SiteHeader />
    <main class="flex-1">
      <slot />
    </main>
    <SiteFooter v-if="footer" class="px-5 py-10 text-zinc-950 lg:px-10" />
  </div>
</template>
