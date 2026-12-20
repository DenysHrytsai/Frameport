<!-- Logo lockup: the mark and the "Frameport" wordmark (outlined Geist SemiBold), links home. -->
<template>
  <NuxtLink to="/" class="inline-flex text-ink" aria-label="Frameport home">
    <svg viewBox="0 0 147 32" class="h-8 w-auto" fill="currentColor" aria-hidden="true">
      <LogoMark width="32" height="32" class="text-ice-500" />
      <path :d="WORDMARK_PATH" />
    </svg>
  </NuxtLink>
</template>
