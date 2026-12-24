<template>
  <div class="flex min-h-dvh flex-col">
    <SiteHeader />
    <main class="flex-1 pt-[124px]">
      <slot />
    </main>
    <!-- My projects and Account are a workspace: no footer under them. -->
    <SiteFooter class="px-10 pt-16 pb-10 text-ink" v-if="!/^\/(projects|account)/.test($route.path)" />
  </div>
</template>
