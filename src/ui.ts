import JSZip from 'jszip'
import type { CodeToUi, UiToCode } from './messages.ts'

const buttons = document.querySelectorAll('button')
const status = document.getElementById('status') as HTMLElement

function send(msg: UiToCode, label: string) {
  buttons.forEach((b) => (b.disabled = true))
  status.textContent = label
  parent.postMessage({ pluginMessage: msg }, '*')
}

function download(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

document.getElementById('export')!.onclick = () => send({ type: 'export' }, 'Exporting…')
document.getElementById('dump')!.onclick = () => send({ type: 'dump' }, 'Dumping…')

window.onmessage = async (event: MessageEvent) => {
  const msg = event.data?.pluginMessage as CodeToUi | undefined
  if (!msg) return
  if (msg.type === 'progress') {
    status.textContent = msg.message
    return
  }

  try {
    if (msg.type === 'files') {
      status.textContent = 'Zipping…'
      const zip = new JSZip()
      for (const [path, content] of Object.entries(msg.files)) zip.file(path, content)
      download(await zip.generateAsync({ type: 'blob' }), `${msg.name}.zip`)
      status.textContent = msg.warnings
        ? `Done with ${msg.warnings} warning(s), see FRAMEPORT_WARNINGS.md.`
        : 'Done.'
    } else if (msg.type === 'dump') {
      download(new Blob([msg.json], { type: 'application/json' }), 'frameport-dump.json')
      status.textContent = `Dump saved (${Math.round(msg.json.length / 1024)} KB).`
    } else if (msg.type === 'error') {
      status.textContent = `Error: ${msg.message}`
    }
  } catch (e) {
    status.textContent = `Error: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    buttons.forEach((b) => (b.disabled = false))
  }
}
