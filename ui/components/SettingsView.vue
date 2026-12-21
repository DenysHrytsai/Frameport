<script setup lang="ts">
import { ArrowLeft, FileJson, LogOut } from 'lucide-vue-next'
import IconButton from './IconButton.vue'
import UiButton from './UiButton.vue'

defineProps<{ account: string | null }>() // the site account's name, when signed in
defineEmits<{ dump: []; close: []; signOut: [] }>()
const components = defineModel<string>('components', { required: true })
</script>

<template>
  <section class="flex flex-col gap-4 p-4">
    <div class="-ml-2 flex items-center gap-1">
      <IconButton label="Back" @click="$emit('close')"><ArrowLeft /></IconButton>
      <h1 class="text-title font-semibold">Settings</h1>
    </div>

    <label class="flex flex-col gap-1.5">
      <span class="text-small font-medium text-fg-secondary">Your components</span>
      <span class="text-small text-fg-tertiary">Instances of these Figma components become yours in the code, with their text inside.</span>
      <textarea
        v-model.lazy="components"
        rows="4"
        spellcheck="false"
        placeholder="Button = UButton"
        class="max-h-60 min-h-[90px] resize-y rounded-lg border border-line bg-inset px-2.5 py-2 font-mono text-small leading-[18px] text-fg outline-none placeholder:text-fg-tertiary focus:border-focus focus:ring-[0.5px] focus:ring-focus"
      />
      <span class="text-small text-fg-tertiary">One per line: Figma component = component. Saved in this file for the whole team.</span>
    </label>

    <div class="flex flex-col gap-1.5">
      <span class="text-small font-medium text-fg-secondary">Frameport account</span>
      <div v-if="account" class="flex items-center gap-3">
        <UiButton variant="secondary" @click="$emit('signOut')">
          <LogOut aria-hidden="true" />
          Sign out
        </UiButton>
        <span class="text-small text-fg-tertiary">Signed in as {{ account }}. Exports with Save to My projects on go there.</span>
      </div>
      <span v-else class="text-small text-fg-tertiary">Not signed in. Turn on Save to My projects under the pages to sign in.</span>
    </div>

    <div class="flex flex-col gap-1.5">
      <span class="text-small font-medium text-fg-secondary">Developer</span>
      <div class="flex items-center gap-3">
        <UiButton variant="secondary" @click="$emit('dump')">
          <FileJson aria-hidden="true" />
          Dump selection
        </UiButton>
        <span class="text-small text-fg-tertiary">Saves the raw layer data as JSON for a bug report.</span>
      </div>
    </div>
  </section>
</template>
