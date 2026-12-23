<template>
  <div class="relative flex min-h-dvh flex-col">
    <!-- Next to the header's circle; scrolls away while the header stays. -->
    <AppWordmark class="absolute top-[49px] left-[93px]" />
    <SiteHeader />
    <main class="flex-1">
      <slot />
    </main>
    <!-- My projects and Account are a workspace: no install pitch under them. -->
    <SiteFooter v-if="!/^\/(projects|account)/.test($route.path)" />
  </div>
</template>
