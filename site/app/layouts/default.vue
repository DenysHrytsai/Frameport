<script setup lang="ts">
// My projects and Account are a workspace on the grey page; the rest are texts on white, which draw
// their own top under the menu.
const route = useRoute()
const workspace = computed(() => /^\/(projects|account)/.test(route.path))
</script>

<template>
  <div class="flex min-h-dvh flex-col" :class="{ 'bg-white': !workspace }">
    <SiteHeader />
    <main class="flex-1" :class="{ 'pt-[124px]': workspace }">
      <slot />
    </main>
    <SiteFooter v-if="!workspace" class="px-5 py-10 text-zinc-950 lg:px-10" />
  </div>
</template>
