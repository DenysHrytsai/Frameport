// The Frameport site: signing the plugin in and saving exports to My projects. No Vue here.
import type { SaveMeta } from '../src/core/messages.ts'

// ponytail: the dev server; the real domain goes here (and in manifest.json) when the site is deployed.
export const SITE_URL = 'http://localhost:3000'

// Opens the site's Connect page with a fresh random key, then asks the site every 2 s for the token
// it hands out once the person presses Connect. Gives up after 10 minutes or when aborted.
export async function signIn(signal: AbortSignal): Promise<{ token: string; name: string; provider: string } | null> {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
  window.open(`${SITE_URL}/plugin?key=${key}`, '_blank')
  const until = Date.now() + 10 * 60 * 1000
  while (Date.now() < until && !signal.aborted) {
    await new Promise((r) => setTimeout(r, 2000))
    const res = await fetch(`${SITE_URL}/api/plugin/token?key=${key}`, { signal }).catch(() => null)
    if (res?.status === 200) return res.json()
  }
  return null
}

export async function signOut(token: string) {
  await fetch(`${SITE_URL}/api/plugin/token`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } }).catch(() => {})
}

export class SignedOut extends Error {}

// One more version of the project in My projects; the number it got.
export async function save(
  token: string,
  name: string,
  zip: Blob,
  meta: SaveMeta,
  thumb?: Uint8Array,
): Promise<{ projectId: string; number: number }> {
  const form = new FormData()
  form.append('name', name)
  form.append('meta', JSON.stringify(meta))
  form.append('zip', zip, `${name}.zip`)
  if (thumb) form.append('thumb', new Blob([thumb as BlobPart], { type: 'image/png' }), 'thumb.png')
  const res = await fetch(`${SITE_URL}/api/projects`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form })
  if (res.status === 401) throw new SignedOut()
  if (!res.ok) throw new Error(`the site answered ${res.status}`)
  const body = (await res.json()) as { projectId: string; version: { number: number } }
  return { projectId: body.projectId, number: body.version.number }
}
