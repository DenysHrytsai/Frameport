import JSZip from 'jszip'

// The files of one saved version, unpacked in the browser: text files for the Code tab and the
// preview, everything under public/ as bytes for the preview's images.
export function useProjectFiles(versionId: Ref<string | undefined>) {
  return useAsyncData(
    () => `files-${versionId.value}`,
    async () => {
      if (!versionId.value) return null
      const zip = await JSZip.loadAsync(await $fetch<ArrayBuffer>(`/api/versions/${versionId.value}/zip`, { responseType: 'arrayBuffer' }))
      const texts: Record<string, string> = {}
      const assets: Record<string, Uint8Array> = {}
      for (const file of Object.values(zip.files)) {
        if (file.dir) continue
        if (file.name.startsWith('public/') && !file.name.endsWith('.md')) assets[file.name] = await file.async('uint8array')
        else texts[file.name] = await file.async('string')
      }
      return { texts, assets, count: Object.keys(texts).length + Object.keys(assets).length }
    },
    { server: false, watch: [versionId] },
  )
}
