<template>
  <div class="relative flex min-h-dvh flex-col">
    <!-- Next to the header's circle; scrolls away while the header stays. -->
    <AppWordmark class="absolute top-[49px] left-[93px]" />
    <SiteHeader />
    <main class="flex-1">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
