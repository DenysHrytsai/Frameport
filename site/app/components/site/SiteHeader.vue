<!-- The mark, the sections and Install. The header stays on top while scrolling, with no
     background of its own, and moves up a little once the page moves; the mark then gets its
     white circle. The wordmark is not part of it: it sits in the layout and scrolls away. -->
<template>
  <header class="site-header sticky top-0 z-50 grid grid-cols-[1fr_auto_1fr] items-center px-10 pt-8 pb-[22px]">
    <NuxtLink
      to="/"
      aria-label="Frameport home"
      class="logo-circle flex size-[50px] items-center justify-center justify-self-start rounded-full border border-line bg-surface text-ice-500 shadow-float"
    >
      <LogoMark class="size-7" />
    </NuxtLink>
    <SiteNav />
    <!-- Install goes through Sign in: the plugin needs an account to save projects. -->
    <UiButton to="/sign-in" variant="brand" size="sm" class="justify-self-end">Install</UiButton>
  </header>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: scroll()) {
    .site-header {
      animation: lift linear both;
      animation-timeline: scroll(root);
      animation-range: 0 120px;
    }

    .logo-circle {
      animation: circle-in linear both;
      animation-timeline: scroll(root);
      animation-range: 0 120px;
    }
  }
}

/* The circle starts invisible: at the top the mark stands next to the wordmark, as in the logo. */
@keyframes circle-in {
  from {
    background-color: transparent;
    border-color: transparent;
    box-shadow: none;
  }
}

@keyframes lift {
  to {
    translate: 0 -16px;
  }
}
</style>
