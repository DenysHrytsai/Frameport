<!-- The mark, the sections and Install. The header stays on top while scrolling, with no
     background of its own, and moves up a little once the page moves; the mark then gets its
     white circle. The wordmark is not part of it: it sits in the layout and scrolls away. -->
<script setup lang="ts">
const route = useRoute()
const { loggedIn } = useUserSession()

// On the home page the link goes nowhere new, so the router does nothing: scroll up instead.
// From any other page it opens home, which starts at the top anyway.
function toTop() {
  if (route.path !== '/') return
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}
</script>

<template>
  <header class="site-header sticky top-0 z-50 grid grid-cols-[1fr_auto_1fr] items-center px-10 pt-8 pb-10">
    <NuxtLink
      to="/"
      aria-label="Frameport home"
      @click="toTop"
      class="logo-circle flex size-[52px] items-center justify-center justify-self-start rounded-full bg-surface text-ice-500"
    >
      <LogoMark class="size-7" />
    </NuxtLink>
    <SiteNav />
    <div class="flex items-center gap-3 justify-self-end">
      <!-- Install goes through Sign in first: the plugin needs an account to save projects. -->
      <UiButton :to="loggedIn ? PLUGIN_URL : '/sign-in'" variant="brand" size="sm">Install</UiButton>
      <AccountMenu />
    </div>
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

    /* Transparent until the page scrolls: a page too short to scroll has no timeline, so the
       animation does nothing and this is what shows. */
    .logo-circle {
      background-color: transparent;
      animation: circle-in linear both;
      animation-timeline: scroll(root);
      animation-range: 0 120px;
    }
  }
}

/* The circle starts invisible: at the top the mark stands next to the wordmark, as in the logo. */
@keyframes circle-in {
  to {
    background-color: var(--color-surface);
  }
}

@keyframes lift {
  to {
    translate: 0 -16px;
  }
}
</style>
