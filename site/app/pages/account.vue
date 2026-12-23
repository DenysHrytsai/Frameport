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
})

async function run(action: () => Promise<unknown>, done: string) {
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
  <div class="px-20 pb-24">
    <div class="flex items-end justify-between gap-6">
      <h1 class="text-5xl leading-[54px] font-medium tracking-[-0.03em] text-ice-950">Account</h1>
      <p :role="failed ? 'alert' : 'status'" class="text-[15px]" :class="failed ? 'text-danger' : 'text-ice-800'">{{ message }}</p>
    </div>

    <div v-if="user && account" class="mt-8 grid grid-cols-[clamp(300px,28.6vw,412px)_minmax(0,1fr)] gap-6">
      <AccountProfile :user="user" :since="account.createdAt" @sign-out="leave" />
      <div class="grid grid-rows-[1fr_auto] gap-6">
        <AccountMethods :methods="account.methods" @disconnect="disconnectMethod" />
        <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <AccountPlugins :plugins="account.plugins" @disconnect="disconnectPlugin" />
          <section class="flex flex-col items-start justify-between gap-8 rounded-card bg-line p-9">
            <div class="flex flex-col gap-2">
              <h2 class="text-card">Delete account</h2>
              <p class="text-sm text-ink-muted">Removes every saved project. Zips you downloaded stay with you.</p>
            </div>
            <button type="button" class="rounded-full bg-surface px-[18px] py-2.5 text-sm font-medium text-danger transition-colors duration-200 hover:bg-danger hover:text-white" @click="deleteAccount">
              Delete…
            </button>
          </section>
        </div>
      </div>
    </div>
    <p v-else class="mt-8 text-ink-muted">The account didn’t load. Reload the page.</p>
  </div>
</template>
