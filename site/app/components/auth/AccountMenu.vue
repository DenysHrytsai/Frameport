<!-- The avatar in the header and the menu it opens, black like the main menu. It is a native popover:
     it closes on Escape and on a click outside without any script of ours. -->
<script setup lang="ts">
const { user, clear } = useUserSession()
const menu = useTemplateRef<HTMLElement>('menu')

const LINKS = [
  { label: 'My projects', to: '/projects' },
  { label: 'Account', to: '/account' },
  { label: 'Docs', to: '/docs' },
]

async function signOut() {
  menu.value?.hidePopover()
  await clear()
  await navigateTo('/')
}
</script>

<template>
  <template v-if="user">
    <button type="button" popovertarget="account-menu" aria-label="Account menu" class="block rounded-full">
      <UserAvatar :user="user" class="size-11 text-lg" />
    </button>

    <div id="account-menu" ref="menu" popover class="account-menu w-80 max-w-[calc(100vw-24px)] rounded-card bg-zinc-950 p-3 text-base font-medium text-white shadow-menu ring-1 ring-white/15">
      <p class="px-4 pt-3 wrap-anywhere">
        {{ user.name }}
        <!-- A long address breaks after the @, not inside a word. -->
        <span class="block font-normal text-zinc-400"><template v-for="(part, i) in user.email.split(/(?<=@)/)" :key="i"><wbr v-if="i" />{{ part }}</template></span>
      </p>
      <nav aria-label="Account" class="mt-5 text-card">
        <NuxtLink
          v-for="link in LINKS"
          :key="link.to"
          :to="link.to"
          class="block rounded-full px-4 py-2 hover:bg-white/10"
          :class="{ 'text-ice-300': $route.path.startsWith(link.to) }"
          @click="menu?.hidePopover()"
        >
          {{ link.label }}
        </NuxtLink>
      </nav>
      <button type="button" class="mt-5 h-[52px] w-full rounded-full bg-white/15 transition-colors duration-200 hover:bg-ice-300 hover:text-zinc-950" @click="signOut">Sign out</button>
    </div>
  </template>
</template>

<style scoped>
/* Under the photo, lined up with its right edge (see SiteHeader). */
.account-menu {
  inset: 86px 40px auto auto;
  max-height: calc(100dvh - 98px);
  margin: 0;
  color-scheme: dark;
  scrollbar-width: thin;
}

@media (max-width: 560px) {
  .account-menu {
    right: 12px;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .account-menu:popover-open {
    transition:
      opacity 200ms,
      translate 300ms var(--ease-out-soft);

    @starting-style {
      opacity: 0;
      translate: 0 -10px;
    }
  }
}
</style>
