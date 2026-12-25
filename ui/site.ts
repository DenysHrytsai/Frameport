// The Frameport site: signing the plugin in and saving exports to My projects. No Vue here.
import type { Account, SaveMeta } from '../src/core/messages.ts'

// `npm run watch` and `npm run ui:dev` talk to the local site. The domain is also in manifest.json.
export const SITE_URL =
  import.meta.env.MODE === 'development' ? 'http://localhost:3000' : 'https://frameport.belgiumcentral.cloudapp.azure.com'

// Gets a one-time pair from the site: the key goes into the address of its Connect page, the secret
// stays here. Then asks every 2 s, with the secret, for the token the site hands out once the person
// presses Connect. Gives up after 10 minutes or when aborted.
export async function signIn(signal: AbortSignal): Promise<Omit<Account, 'save'> | null> {
  const start = await fetch(`${SITE_URL}/api/plugin/start`, { method: 'POST', signal }).catch(() => null)
  if (!start?.ok) return null
  const { key, secret } = (await start.json()) as { key: string; secret: string }
  // app=1: Figma's desktop app, which the site can bring back with a figma:// link; in a browser it's a tab.
  const app = /Electron|Figma\//.test(navigator.userAgent) ? '&app=1' : ''
  window.open(`${SITE_URL}/plugin?key=${key}${app}`, '_blank')
  const until = Date.now() + 10 * 60 * 1000
  while (Date.now() < until && !signal.aborted) {
    await new Promise((r) => setTimeout(r, 2000))
    const res = await fetch(`${SITE_URL}/api/plugin/token`, { headers: { authorization: `Bearer ${secret}` }, signal }).catch(() => null)
    if (res?.status === 200) return res.json()
  }
  return null
}

export async function signOut(token: string) {
  await fetch(`${SITE_URL}/api/plugin/token`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } }).catch(() => {})
}

export class SignedOut extends Error {}

// The top of the home page, as much as the project card shows. The whole page of a long design is megabytes.
async function cardPicture(png: Uint8Array): Promise<Blob> {
  const page = await createImageBitmap(new Blob([png as BlobPart]))
  const canvas = new OffscreenCanvas(page.width, Math.min(page.height, Math.round(page.width * 0.78)))
  canvas.getContext('2d')!.drawImage(page, 0, 0)
  return canvas.convertToBlob({ type: 'image/png' })
}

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
  if (thumb) form.append('thumb', await cardPicture(thumb), 'thumb.png')
  const res = await fetch(`${SITE_URL}/api/projects`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form })
  if (res.status === 401) throw new SignedOut()
  if (res.status === 413) throw new Error((await res.json()).statusMessage)
  if (!res.ok) throw new Error(`the site answered ${res.status}`)
  const body = (await res.json()) as { projectId: string; version: { number: number } }
  return { projectId: body.projectId, number: body.version.number }
}
