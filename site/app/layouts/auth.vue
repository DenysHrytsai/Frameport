<!-- Sign in and the page right after it: the logo and a way back home, nothing else. -->
<template>
  <div class="flex min-h-dvh flex-col">
    <div class="flex items-center justify-between px-11 pt-10">
      <AppLogo />
      <NuxtLink to="/" class="text-sm font-medium text-ice-800 hover:text-ice-950">← Back to home</NuxtLink>
    </div>
    <main class="flex flex-1 flex-col items-center">
      <slot />
    </main>
  </div>
</template>
