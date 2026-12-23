// The account photo as a data URL, for the plugin: Figma lets it load pictures only from the domains
// in its manifest, and each provider keeps them somewhere else. No photo in time means initials.
export async function avatarDataUrl(url: string | null) {
  if (!url) return null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) })
    const type = res.headers.get('content-type') ?? ''
    const bytes = Buffer.from(await res.arrayBuffer())
    // The plugin keeps it in figma.clientStorage, 5 MB for everything.
    if (!res.ok || !type.startsWith('image/') || bytes.length > 1_000_000) return null
    return `data:${type};base64,${bytes.toString('base64')}`
  } catch {
    return null
  }
}
