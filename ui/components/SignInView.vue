<script setup lang="ts">
import { ExternalLink, LoaderCircle, Lock } from 'lucide-vue-next'
import figmaLogo from '../../site/public/brand/figma.svg'
import FrameportMark from './FrameportMark.vue'
import UiButton from './UiButton.vue'

defineProps<{ signing: boolean; error: string }>()
defineEmits<{ signIn: []; cancel: [] }>()

const TILE = 'flex size-16 items-center justify-center rounded-[18px] border border-line bg-surface'
</script>

<!-- The first screen until the plugin is linked to a Frameport account: everything else waits for it.
     Looks like the site's Connect page, the next thing the person sees. -->
<template>
  <section class="flex min-h-full flex-col items-center px-7 pb-6 text-center">
    <div class="my-auto flex w-full max-w-[360px] flex-col items-center gap-6 py-8">
      <div class="flex items-center gap-3" aria-hidden="true">
        <span :class="TILE"><FrameportMark class="size-8" /></span>
        <span class="flex items-center gap-1.5" :class="{ signing }">
          <i v-for="n in 5" :key="n" class="dot rounded-full bg-brand" :class="n === 3 ? 'size-2' : 'size-1'" :style="{ animationDelay: `${n * 120}ms` }" />
        </span>
        <span :class="TILE"><img :src="figmaLogo" alt="" width="20" height="30" /></span>
      </div>

      <div class="flex flex-col gap-2" role="status">
        <h1 class="text-h3 font-semibold">{{ signing ? 'Continue in your browser' : 'Sign in to Frameport' }}</h1>
        <p class="text-title text-balance text-fg-secondary">
          {{ signing ? 'Press Connect on the page that opened, then come back here.' : 'Use your Figma, GitHub or Google account. It opens in your browser.' }}
        </p>
      </div>

      <!-- As tall as both buttons, so nothing moves when Cancel appears. -->
      <div class="flex min-h-24 w-full flex-col gap-2">
        <UiButton v-if="!signing" size="site" class="w-full" @click="$emit('signIn')">
          Sign in
          <ExternalLink aria-hidden="true" />
        </UiButton>
        <template v-else>
          <UiButton size="site" class="w-full" disabled>
            <LoaderCircle class="motion-safe:animate-spin" aria-hidden="true" />
            Waiting for Connect…
          </UiButton>
          <UiButton variant="ghost" size="site" class="w-full" @click="$emit('cancel')">Cancel</UiButton>
        </template>
        <p v-if="error && !signing" class="pt-1 text-small text-danger" role="alert">{{ error }}</p>
      </div>
    </div>

    <p class="flex max-w-[360px] gap-2 text-left text-small text-fg-tertiary">
      <Lock class="size-4 shrink-0" aria-hidden="true" />
      Your design stays on this computer. Only exports you save with Save to My projects are uploaded.
    </p>
  </section>
</template>

<style scoped>
/* While the browser has the person, the dots run from Frameport to Figma. */
@media (prefers-reduced-motion: no-preference) {
  .signing .dot {
    animation: pass 1.2s ease-in-out infinite;
  }
}
@keyframes pass {
  0%,
  60%,
  100% {
    opacity: 0.3;
  }
  30% {
    opacity: 1;
  }
}
</style>
