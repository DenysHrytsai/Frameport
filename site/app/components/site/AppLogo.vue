<!-- Logo lockup: the mark and the "Frameport" wordmark (outlined Geist SemiBold), links home. -->
<template>
  <NuxtLink to="/" class="inline-flex text-ink" aria-label="Frameport home">
    <svg viewBox="0 0 147 32" class="h-8 w-auto" fill="currentColor" aria-hidden="true">
      <g class="text-ice-500" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 2.5V29.5M10 22H29.5" opacity="0.35" />
        <path d="M10 29.5V2.5M2.5 10H29.5M2.5 22H10" />
      </g>
      <path :d="WORDMARK_PATH" />
    </svg>
  </NuxtLink>
</template>
