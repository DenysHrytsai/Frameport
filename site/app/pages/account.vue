<!-- Account: who is signed in, the ways in, the plugins that save here, and deleting it all. -->
<script setup lang="ts">
definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Account — Frameport' })

const route = useRoute()
const { user, clear } = useUserSession()
const { data: account, refresh } = await useFetch('/api/account')

const NAMES: Record<string, string> = { figma: 'Figma', github: 'GitHub', google: 'Google' }
const failed = ref(route.query.error !== undefined)
const message = ref(failed.value ? 'Connecting didn’t finish. Try again.' : connected())

// Back from the provider after Connect: say what happened.
function connected() {
  const name = NAMES[String(route.query.connected)]
  if (!name) return ''
  const moved = Number(route.query.moved) || 0
  return `${name} is connected.${moved ? ` ${count(moved, 'project')} moved here.` : ''}`
}
// Once: a reload or a shared link shouldn't repeat it.
onMounted(() => {
  if (message.value) history.replaceState(history.state, '', '/account')
  watch(message, hideLater, { immediate: true })
})

// The message leaves by itself: the page shows how things are.
let timer: ReturnType<typeof setTimeout> | undefined
function hideLater() {
  clearTimeout(timer)
  if (message.value) timer = setTimeout(() => (message.value = ''), 8000)
}
onUnmounted(() => clearTimeout(timer))

async function run(action: () => Promise<unknown>, done: string) {
  message.value = ''
  try {
    await action()
    failed.value = false
    message.value = done
  } catch {
    failed.value = true
    message.value = 'That didn’t work. Try again.'
  }
  await refresh()
}

function disconnectMethod(id: string, name: string) {
  if (!confirm(`Disconnect ${name}? Signing in with it will open a new, empty account. Your projects stay here.`)) return
  return run(() => $fetch(`/api/account/identities/${encodeURIComponent(id)}`, { method: 'DELETE' }), `${name} is disconnected.`)
}

function disconnectPlugin(id: string) {
  if (!confirm('Disconnect this plugin? It will ask to sign in again.')) return
  return run(() => $fetch(`/api/account/plugins/${id}`, { method: 'DELETE' }), 'The plugin is disconnected.')
}

async function leave() {
  await clear()
  await navigateTo('/')
}

async function deleteAccount() {
  const projects = account.value?.projects ? ` and ${count(account.value.projects, 'project')} in it` : ''
  if (!confirm(`Delete your account${projects}? This can't be undone.`)) return
  message.value = ''
  try {
    await $fetch('/api/account', { method: 'DELETE' })
  } catch {
    failed.value = true
    message.value = 'The account wasn’t deleted. Try again.'
    return
  }
  await leave()
}
</script>

<template>
  <div>
    <TitleFrame :name="`${user?.name || 'Frameport'} / Account`" title="Account" kind="Signed in with" :file="NAMES[user?.provider ?? ''] ?? 'Frameport'" />

    <div v-if="user && account" class="flex flex-col gap-24 px-5 pt-8 pb-24 lg:gap-36 lg:px-10 lg:pt-14 lg:pb-32">
      <AccountProfile :user="user" :since="account.createdAt" :projects="account.projects" @sign-out="leave" />
      <AccountMethods :methods="account.methods" @disconnect="disconnectMethod" />
      <AccountPlugins :plugins="account.plugins" @disconnect="disconnectPlugin" />
      <AccountSection title="Delete account" text="Removes every project saved here. Zips you downloaded stay with you.">
        <div class="border-y-2 border-zinc-950 py-6">
          <button type="button" class="h-[52px] rounded-full border-2 border-danger px-6 text-base font-medium text-danger transition-colors duration-200 hover:bg-danger hover:text-white max-sm:w-full" @click="deleteAccount">Delete account…</button>
        </div>
      </AccountSection>
    </div>
    <div v-else-if="!account" class="px-5 pt-8 pb-24 lg:px-10 lg:pt-14">
      <p class="text-2xl tracking-[-0.02em] text-zinc-950" role="alert">The account didn’t load.</p>
      <UiButton variant="solid" size="lg" class="mt-8" @click="refresh()">Try again</UiButton>
    </div>

    <!-- Over the page, so it is seen from any part of it. -->
    <div class="pointer-events-none fixed inset-x-5 bottom-6 z-40 flex justify-center" :role="failed ? 'alert' : 'status'">
      <p v-if="message" class="rounded-[26px] bg-zinc-950 px-6 outline-4 outline-white py-3.5 text-base font-medium text-white">{{ message }}</p>
    </div>
  </div>
</template>
