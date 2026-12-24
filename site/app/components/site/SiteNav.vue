<!-- The dark pill with the sections and Install. -->
<script setup lang="ts">
const { loggedIn } = useUserSession()

const LINKS = [
  { label: 'Docs', to: '/docs' },
  { label: 'My projects', to: '/projects' },
]

// From the home page the logo goes nowhere new, so the router does nothing: scroll up instead.
const toTop = () => scrollTo(0, 0)
</script>

<template>
  <nav
    class="flex h-14 w-max items-center gap-1 rounded-full bg-zinc-950 pr-1.5 pl-4 text-base font-medium whitespace-nowrap text-white ring-1 ring-white/15"
    aria-label="Main"
  >
    <NuxtLink to="/" aria-label="Frameport home" @click="toTop" class="mr-2 text-ice-300"><LogoMark class="size-7" /></NuxtLink>
    <!-- Docs stays lit on every article under it, My projects on every project. -->
    <NuxtLink
      v-for="link in LINKS"
      :key="link.to"
      :to="link.to"
      class="rounded-full px-3.5 py-2 max-[380px]:px-2"
      :class="$route.path.startsWith(link.to) ? 'bg-white/15' : 'hover:bg-white/10'"
    >
      {{ link.label }}
    </NuxtLink>
    <NuxtLink :to="REPO_URL" target="_blank" class="rounded-full px-3.5 py-2 hover:bg-white/10 max-[640px]:hidden">GitHub</NuxtLink>
    <!-- Install goes through Sign in first: the plugin needs an account to save projects.
         A phone has room for it or for the account photo, not for both. -->
    <NuxtLink
      :to="loggedIn ? '/docs/install' : '/sign-in'"
      class="ml-1 flex h-11 items-center rounded-full bg-ice-300 px-5 text-zinc-950 hover:bg-ice-200"
      :class="{ 'max-[560px]:hidden': loggedIn }"
    >
      Install
    </NuxtLink>
  </nav>
</template>
