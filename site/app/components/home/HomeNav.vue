<!-- The dark pill with the sections and Install. -->
<script setup lang="ts">
// The link goes nowhere new, so the router does nothing: scroll up instead.
const toTop = () => scrollTo(0, 0)
</script>

<template>
  <nav
    class="flex h-14 w-max items-center gap-1 rounded-full bg-zinc-950 pr-1.5 pl-4 text-base font-medium whitespace-nowrap text-white ring-1 ring-white/15"
    aria-label="Main"
  >
    <NuxtLink to="/" aria-label="Frameport home" @click="toTop" class="mr-2 text-ice-300"><LogoMark class="size-7" /></NuxtLink>
    <NuxtLink to="/docs" class="rounded-full px-3.5 py-2 @max-[380px]:px-2 hover:bg-white/10">Docs</NuxtLink>
    <NuxtLink to="/projects" class="rounded-full px-3.5 py-2 @max-[380px]:px-2 hover:bg-white/10">My projects</NuxtLink>
    <NuxtLink :to="REPO_URL" target="_blank" class="rounded-full px-3.5 py-2 hover:bg-white/10 @max-[640px]:hidden">GitHub</NuxtLink>
    <NuxtLink to="/sign-in" class="ml-1 flex h-11 items-center rounded-full bg-ice-300 px-5 text-zinc-950 hover:bg-ice-200">Install</NuxtLink>
  </nav>
</template>
