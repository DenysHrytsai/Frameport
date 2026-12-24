<!-- The avatar in the header and the menu it opens. The menu is a native popover: it closes on
     Escape and on a click outside without any script of ours. -->
<script setup lang="ts">
import { BookOpen, Folder, LogOut, User } from 'lucide-vue-next'

const { user, clear } = useUserSession()
const menu = useTemplateRef<HTMLElement>('menu')

const LINKS = [
  { label: 'My projects', to: '/projects', icon: Folder },
  { label: 'Account', to: '/account', icon: User },
  { label: 'Docs', to: '/docs', icon: BookOpen },
]
const ROW = 'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200 hover:bg-ice-50'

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

    <div id="account-menu" ref="menu" popover class="account-menu w-70 rounded-panel border border-line bg-surface p-2 shadow-menu">
      <div class="flex items-center gap-3 px-3 pt-3 pb-3.5">
        <UserAvatar :user="user" class="size-11 border border-line text-lg" />
        <p class="flex min-w-0 flex-col gap-0.5 font-medium">
          <span class="text-xs text-ink-subtle">Signed in</span>
          <span class="truncate text-sm text-ink">{{ user.email }}</span>
        </p>
      </div>
      <hr class="border-line" />
      <nav aria-label="Account" class="flex flex-col gap-0.5 py-0.5">
        <NuxtLink v-for="link in LINKS" :key="link.to" :to="link.to" :class="ROW" class="text-ink" @click="menu?.hidePopover()">
          <component :is="link.icon" class="size-4" aria-hidden="true" />
          {{ link.label }}
        </NuxtLink>
      </nav>
      <hr class="border-line" />
      <button type="button" :class="ROW" class="mt-0.5 w-full text-danger" @click="signOut">
        <LogOut class="size-4" aria-hidden="true" />
        Sign out
      </button>
    </div>
  </template>
</template>

<style scoped>
/* Under the photo, lined up with its right edge (see SiteHeader). */
.account-menu {
  inset: 86px 40px auto auto;
  margin: 0;
}

@media (max-width: 560px) {
  .account-menu {
    right: 12px;
  }
}
</style>
