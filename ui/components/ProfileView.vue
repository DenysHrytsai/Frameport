<script setup lang="ts">
import { ArrowLeft, BookOpen, Folder, LogOut, MessageCircle, SlidersHorizontal, Sparkles } from 'lucide-vue-next'
import type { Account } from '../../src/core/messages.ts'
import { SITE_URL } from '../site.ts'
import AccountAvatar from './AccountAvatar.vue'
import IconButton from './IconButton.vue'

defineProps<{ account: Account; signedInWith: string | null }>()
defineEmits<{ settings: []; signOut: []; close: [] }>()

const REPO_URL = 'https://github.com/DenysHrytsai/Frameport'
const LINKS = [
  { icon: BookOpen, title: 'Docs', href: `${SITE_URL}/docs` },
  { icon: Sparkles, title: 'What’s new', href: `${REPO_URL}/blob/main/CHANGELOG.md` },
  { icon: MessageCircle, title: 'Report a problem', href: `${REPO_URL}/issues/new` },
]
const TILE =
  'flex h-[88px] cursor-pointer flex-col items-start justify-between rounded-[10px] bg-inset p-3 text-left font-medium transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-focus [.figma-dark_&]:not-hover:bg-surface [&_svg]:size-5 [&_svg]:text-fg-brand'
// The # of the logo, whole and in one tone, on both sides of the photo.
const HASH = 'M20 5V59M44 5V59M5 20H59M5 44H59'
</script>

<!-- Behind the photo in the header: who is signed in, and everything that is not about the open file. -->
<template>
  <section class="flex flex-col gap-6 p-4">
    <IconButton label="Back" class="-ml-2" @click="$emit('close')"><ArrowLeft /></IconButton>

    <div class="-mt-8 flex flex-col items-center gap-3 text-center">
      <div class="relative">
        <svg viewBox="0 0 64 64" class="hash -top-1 -left-13 opacity-25" aria-hidden="true"><path :d="HASH" /></svg>
        <svg viewBox="0 0 64 64" class="hash -right-13 -bottom-1 opacity-45" aria-hidden="true"><path :d="HASH" /></svg>
        <AccountAvatar :account="account" class="relative size-21 text-h3 font-medium ring-4 ring-canvas" />
      </div>
      <div class="flex max-w-full flex-col gap-0.5">
        <h1 class="truncate text-h4 font-semibold">{{ account.name }}</h1>
        <p class="truncate text-fg-secondary">{{ account.email ?? signedInWith }}</p>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <a :href="`${SITE_URL}/projects`" target="_blank" rel="noopener noreferrer" :class="TILE">
        <Folder aria-hidden="true" />
        My projects
      </a>
      <button type="button" :class="TILE" @click="$emit('settings')">
        <SlidersHorizontal aria-hidden="true" />
        Settings
      </button>
      <a v-for="l in LINKS" :key="l.title" :href="l.href" target="_blank" rel="noopener noreferrer" :class="TILE">
        <component :is="l.icon" aria-hidden="true" />
        {{ l.title }}
      </a>
      <button type="button" :class="TILE" @click="$emit('signOut')">
        <LogOut aria-hidden="true" />
        Sign out
      </button>
    </div>
  </section>
</template>

<style scoped>
.hash {
  position: absolute;
  width: 56px;
  fill: none;
  stroke: var(--color-brand);
  stroke-width: 5;
  stroke-linecap: round;
}
</style>
