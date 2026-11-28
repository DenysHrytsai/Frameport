// Talking to the plugin's main thread (src/plugin/code.ts) and saving files. No Vue here.
import JSZip from 'jszip'
import type { CodeToUi, UiToCode } from '../src/core/messages.ts'

export function send(msg: UiToCode) {
  parent.postMessage({ pluginMessage: msg }, '*')
}

export function onMessage(handler: (msg: CodeToUi) => void) {
  window.addEventListener('message', (event: MessageEvent) => {
    // Outside Figma (ui:dev) our own messages to `parent` land here too: take only the mock's replies.
    if (import.meta.env.DEV && window.parent === window && !event.data?.fromMock) return
    const msg = event.data?.pluginMessage as CodeToUi | undefined
    if (msg) handler(msg)
  })
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function zip(files: Record<string, string | Uint8Array>): Promise<Blob> {
  const z = new JSZip()
  for (const [path, content] of Object.entries(files)) z.file(path, content)
  return z.generateAsync({ type: 'blob' })
}
