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
// Two accounts of one provider are possible after a merge: each has its own tile.
const tiles = computed(() =>
  PROVIDERS.flatMap((p): ((typeof PROVIDERS)[number] & { method?: { id: string; label: string } })[] => {
    const own = props.methods.filter((m) => m.id.startsWith(`${p.id}:`))
    return own.length ? own.map((method) => ({ ...p, method })) : [p]
  }),
)
</script>

<template>
  <section class="flex min-h-[344px] flex-col justify-between gap-6 rounded-card bg-surface p-9">
    <div class="flex flex-col gap-1.5">
      <h2 class="text-card text-ice-950">Every way in opens the same projects.</h2>
      <p class="text-[15px] leading-[22px] text-ink-muted">Connect the accounts you use, then sign in with any of them. Projects saved there move here.</p>
    </div>

    <ul class="grid grid-cols-3 gap-3">
      <li
        v-for="t in tiles"
        :key="t.method?.id ?? t.id"
        class="flex min-h-[188px] min-w-0 flex-col justify-between rounded-panel p-[18px]"
        :class="t.method ? 'bg-page' : 'outline-[1.5px] -outline-offset-[1.5px] outline-ice-300 outline-dashed'"
      >
        <div class="flex items-start justify-between">
          <span class="flex size-12 items-center justify-center rounded-tile" :class="t.method ? 'bg-surface' : 'bg-ice-50'">
            <IconGoogle v-if="t.id === 'google'" class="size-[22px]" />
            <Github v-else-if="t.id === 'github'" class="size-[22px]" aria-hidden="true" />
            <img v-else src="/brand/figma.svg" alt="" width="15" height="22" />
          </span>
          <span v-if="t.method" class="text-xs font-medium text-ink-muted">Connected</span>
        </div>

        <div class="flex flex-wrap items-end justify-between gap-x-3 gap-y-2.5">
          <div class="flex min-w-0 flex-col gap-0.5">
            <h3 class="text-[17px] leading-6 font-medium text-ice-950">{{ t.name }}</h3>
            <p class="truncate text-[13px] leading-[18px] text-ink-muted" :title="t.method?.label">{{ t.method?.label ?? 'Not connected yet' }}</p>
          </div>
          <form v-if="!t.method" method="post" action="/api/account/connect">
            <button name="provider" :value="t.id" :aria-label="`Connect ${t.name}`" class="rounded-full bg-ice-800 px-[18px] py-2.5 text-sm leading-[18px] font-medium text-ice-50 transition-colors duration-200 hover:bg-ice-700">
              Connect
            </button>
          </form>
          <!-- The last one stays: without it nobody could get back in. -->
          <button v-else-if="methods.length > 1" type="button" :aria-label="`Disconnect ${t.name}`" class="shrink-0 text-[13px] leading-[18px] font-medium text-ice-800 hover:text-ice-950 hover:underline" @click="emit('disconnect', t.method.id, t.name)">
            Disconnect
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
