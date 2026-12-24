<!-- The Figma, GitHub and Google accounts that open this account, and the ones still to connect.
     Connect is a plain form: it leaves for the provider and comes back to this page. -->
<script setup lang="ts">
import { Github } from 'lucide-vue-next'

const props = defineProps<{ methods: { id: string; label: string }[] }>()
const emit = defineEmits<{ disconnect: [id: string, name: string] }>()

const PROVIDERS = [
  { id: 'google', name: 'Google' },
  { id: 'github', name: 'GitHub' },
  { id: 'figma', name: 'Figma' },
]
// Two accounts of one provider are possible after a merge: each has its own row.
const rows = computed(() =>
  PROVIDERS.flatMap((p): ((typeof PROVIDERS)[number] & { method?: { id: string; label: string } })[] => {
    const own = props.methods.filter((m) => m.id.startsWith(`${p.id}:`))
    return own.length ? own.map((method) => ({ ...p, method })) : [p]
  }),
)
</script>

<template>
  <AccountSection title="Ways to sign in" text="Every way in opens the same projects. Connect one more, and the projects saved there move here.">
    <ul class="border-b-2 border-zinc-950">
      <li v-for="r in rows" :key="r.method?.id ?? r.id" class="flex gap-x-5 gap-y-5 border-t border-line py-6 first:border-t-2 first:border-zinc-950 max-sm:flex-col sm:items-center">
        <div class="flex min-w-0 flex-1 items-center gap-5">
          <span class="flex size-14 shrink-0 items-center justify-center" :class="r.method ? 'bg-ice-300' : 'bg-zinc-100'">
            <IconGoogle v-if="r.id === 'google'" class="size-6" />
            <Github v-else-if="r.id === 'github'" class="size-6 text-zinc-950" aria-hidden="true" />
            <img v-else src="/brand/figma.svg" alt="" width="17" height="25" />
          </span>
          <div class="min-w-0">
            <h3 class="text-card text-zinc-950">{{ r.name }}</h3>
            <p class="text-base wrap-anywhere text-ink-muted">{{ r.method ? `Connected as ${r.method.label}` : 'Not connected yet' }}</p>
          </div>
        </div>
        <form v-if="!r.method" method="post" action="/api/account/connect">
          <UiButton type="submit" name="provider" :value="r.id" variant="solid" size="sm" :aria-label="`Connect ${r.name}`" class="justify-center max-sm:w-full">Connect</UiButton>
        </form>
        <!-- The last one stays: without it nobody could get back in. -->
        <UiButton v-else-if="methods.length > 1" size="sm" :aria-label="`Disconnect ${r.name}`" class="justify-center" @click="emit('disconnect', r.method.id, r.name)">Disconnect</UiButton>
      </li>
    </ul>
  </AccountSection>
</template>
