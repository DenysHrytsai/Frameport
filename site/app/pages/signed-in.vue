<!-- Right after signing in: shows who is signed in and where to go next. Nothing opens on its
     own: the plugin's Figma Community page opens only from the button. -->
<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'

definePageMeta({ layout: 'auth', middleware: 'auth' })
useSeoMeta({ title: 'Signed in — Frameport' })

const { user } = useUserSession()
</script>

<template>
  <AuthScreen v-if="user" :title="['You’re', 'in']" :code="['200', 'OK']">
    <SignedInAs :user="user" />
    <p class="mt-6 text-2xl leading-snug tracking-[-0.02em] text-balance text-zinc-950">
      Get Frameport from Figma Community: click Open in Figma there and the plugin is yours.
    </p>
    <div class="mt-8 flex flex-col gap-3 text-lg font-medium">
      <a
        :href="PLUGIN_URL"
        class="flex h-16 items-center justify-center gap-3 rounded-full bg-zinc-950 px-6 text-white transition-colors duration-200 hover:bg-ice-300 hover:text-zinc-950"
      >
        Open in Figma
        <ArrowRight class="size-5" aria-hidden="true" />
      </a>
      <NuxtLink
        to="/projects"
        class="flex h-16 items-center justify-center rounded-full bg-zinc-100 px-6 text-zinc-950 transition-colors duration-200 hover:bg-ice-200"
      >
        Go to My projects
      </NuxtLink>
    </div>
  </AuthScreen>
</template>
