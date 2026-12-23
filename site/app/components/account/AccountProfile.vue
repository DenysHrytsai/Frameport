<!-- Who is signed in: the photo selected like a frame in Figma, with the person's own cursor on it. -->
<script setup lang="ts">
import type { User } from '#auth-utils'

const props = defineProps<{ user: User; since: string }>()
const emit = defineEmits<{ signOut: [] }>()

// Google's photo address carries its size, 96 px: ask for one that stays sharp here.
const user = computed(() => ({ ...props.user, avatar: props.user.avatar?.replace(/=s\d+-c$/, '=s400-c') ?? null }))
const HANDLES = ['-top-1.5 -left-1.5', '-top-1.5 -right-1.5', '-bottom-1.5 -left-1.5', '-right-1.5 -bottom-1.5']
const TILE = 'tile absolute flex size-[104px] items-center justify-center rounded-[26px]'
</script>

<template>
  <section class="profile relative flex min-h-[624px] flex-col justify-between overflow-hidden rounded-card bg-ice-300 p-9 text-ice-800">
    <div class="flex flex-col gap-1.5">
      <h2 class="truncate text-card">{{ user.name }}</h2>
      <p class="truncate text-[15px] leading-[22px]">{{ user.email }}</p>
    </div>

    <div aria-hidden="true">
      <span :class="TILE" class="top-[205px] -left-5 rotate-[-12deg] bg-ice-200 text-ice-500"><LogoMark class="size-[58px]" /></span>
      <span :class="TILE" class="top-[375px] -right-7 rotate-10 bg-ice-800 text-ice-300"><LogoMark class="size-[58px]" /></span>
      <div class="absolute top-[216px] left-1/2 -translate-x-1/2">
        <UserAvatar :user="user" class="size-44 bg-white text-[72px] font-medium" />
        <div class="selection absolute -inset-2 border-2 border-ice-500">
          <span v-for="h in HANDLES" :key="h" class="absolute size-2.5 border-[1.5px] border-ice-500 bg-white" :class="h" />
        </div>
        <div class="cursor absolute -right-6 -bottom-9 flex">
          <svg viewBox="0 0 22 22" class="size-[22px]">
            <path d="M3 2.5 19 9l-7 2.6L9.2 19 3 2.5Z" class="fill-violet-700 stroke-white" stroke-width="1.5" stroke-linejoin="round" />
          </svg>
          <span class="mt-[18px] -ml-0.5 rounded-md bg-violet-700 px-2 py-1 text-[13px] leading-4 font-medium text-white">You</span>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between gap-4">
      <p class="font-mono text-[13px]">since {{ fullDate(since) }}</p>
      <button type="button" class="rounded-full bg-surface px-[18px] py-2.5 text-sm font-medium transition-colors duration-200 hover:bg-ice-50" @click="emit('signOut')">
        Sign out
      </button>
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

  .tile {
    transition: translate 600ms var(--ease-out-soft);
  }

  .profile:hover {
    & .cursor {
      translate: -10px -10px;
    }

    & .tile:first-child {
      translate: 8px -6px;
    }

    & .tile:nth-child(2) {
      translate: -8px 6px;
    }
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
