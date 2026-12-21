<script setup lang="ts">
import { Lock, LogIn } from 'lucide-vue-next'
import FrameportMark from './FrameportMark.vue'
import UiButton from './UiButton.vue'

defineProps<{ signing: boolean; error: string }>()
defineEmits<{ signIn: []; cancel: [] }>()
</script>

<!-- The first screen until the plugin is linked to a Frameport account: everything else waits for it. -->
<template>
  <section class="flex flex-col gap-5 px-7 pt-9 pb-7">
    <FrameportMark class="size-12" />
    <h1 class="text-h3 font-semibold">Sign in to start</h1>
    <p class="text-fg-secondary">
      Frameport works with your account on the Frameport site. Sign in there with Figma, GitHub or Google, then press Connect and come back
      here.
    </p>
    <div class="flex flex-col gap-2">
      <UiButton size="site" class="w-full" :disabled="signing" @click="$emit('signIn')">
        <LogIn aria-hidden="true" />
        {{ signing ? 'Waiting for the browser…' : 'Sign in' }}
      </UiButton>
      <UiButton v-if="signing" variant="ghost" size="site" class="w-full" @click="$emit('cancel')">Cancel</UiButton>
    </div>
    <p v-if="error && !signing" class="text-small text-fg-secondary" role="alert">{{ error }}</p>
    <p class="flex gap-2 text-small text-fg-tertiary">
      <Lock class="size-4 shrink-0" aria-hidden="true" />
      Your design stays on this computer. Only exports you save with Save to My projects are uploaded.
    </p>
  </section>
</template>
