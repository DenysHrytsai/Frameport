<!-- Who is signed in: the photo selected like a layer in Figma, with the person's own cursor on it. -->
<script setup lang="ts">
import type { User } from '#auth-utils'

const props = defineProps<{ user: User; since: string; projects: number }>()
const emit = defineEmits<{ signOut: [] }>()

// Google's photo address carries its size, 96 px: ask for one that stays sharp here.
const photo = computed(() => props.user.avatar?.replace(/=s\d+-c$/, '=s600-c'))
const name = computed(() => props.user.name || props.user.email)
</script>

<template>
  <section class="grid items-center gap-x-10 gap-y-9 md:grid-cols-2">
    <div class="profile relative flex aspect-[16/11] items-center justify-center overflow-hidden bg-zinc-100" aria-hidden="true">
      <div class="relative aspect-square h-[58%]">
        <img v-if="photo" :src="photo" alt="" class="size-full object-cover" referrerpolicy="no-referrer" />
        <span v-else class="flex size-full items-center justify-center bg-ice-300 text-[clamp(96px,13vw,220px)] leading-none font-medium tracking-[-0.05em] text-zinc-950">{{ name.charAt(0).toUpperCase() }}</span>
        <SelectionFrame class="selection inset-0 text-zinc-950" />
        <div class="cursor absolute -right-9 -bottom-10 flex">
          <svg viewBox="0 0 22 22" class="size-7">
            <path d="M3 2.5 19 9l-7 2.6L9.2 19 3 2.5Z" class="fill-zinc-950 stroke-white" stroke-width="1.5" stroke-linejoin="round" />
          </svg>
          <span class="mt-5 -ml-1 rounded-full bg-zinc-950 px-3 py-1 text-base font-medium text-white">You</span>
        </div>
      </div>
    </div>

    <div class="min-w-0">
      <h2 class="text-[clamp(40px,4.4vw,72px)] leading-[0.95] font-medium tracking-[-0.05em] wrap-anywhere text-zinc-950">{{ name }}</h2>
      <p class="mt-5 text-2xl leading-snug tracking-[-0.02em] wrap-anywhere text-zinc-950">{{ user.email }}</p>
      <p class="mt-2 text-base text-ink-muted">{{ count(projects, 'project') }} · here since {{ fullDate(since) }}</p>
      <div class="mt-8 flex flex-wrap gap-2.5">
        <UiButton to="/projects" variant="solid" size="lg">My projects</UiButton>
        <UiButton size="lg" @click="emit('signOut')">Sign out</UiButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  /* The frame snaps onto the photo when the page opens, then the cursor that did it comes in. */
  .selection {
    animation: snap 450ms cubic-bezier(0.34, 1.56, 0.64, 1) 150ms backwards;
  }

  .cursor {
    transition: translate 500ms var(--ease-out-soft);
    animation: arrive 700ms var(--ease-out-soft) 250ms backwards;
  }

  .profile:hover .cursor {
    translate: -16px -16px;
  }
}

@keyframes snap {
  from {
    opacity: 0;
    scale: 1.12;
  }
}

@keyframes arrive {
  from {
    opacity: 0;
    translate: 70px 60px;
  }
}
</style>
