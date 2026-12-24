<!-- The menu as a part of the example page: a drawing that stays the same whoever is signed in and
     whatever the real menu (SiteNav) gets later. -->
<template>
  <div class="flex h-14 w-max items-center gap-1 rounded-full bg-zinc-950 pr-1.5 pl-4 text-base font-medium whitespace-nowrap text-white ring-1 ring-white/15">
    <LogoMark class="mr-2 size-7 text-ice-300" />
    <span class="px-3.5 py-2 @max-[380px]:px-2">Docs</span>
    <span class="px-3.5 py-2 @max-[380px]:px-2">My projects</span>
    <span class="px-3.5 py-2 @max-[640px]:hidden">GitHub</span>
    <span class="ml-1 flex h-11 items-center rounded-full bg-ice-300 px-5 text-zinc-950">Install</span>
  </div>
</template>
