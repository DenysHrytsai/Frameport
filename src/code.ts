import { dumpSelection } from './dump.ts'
import { extractDocument } from './extract.ts'
import type { CodeToUi, UiToCode } from './messages.ts'

figma.showUI(__html__, { width: 280, height: 180, themeColors: true })

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

figma.ui.onmessage = async (msg: UiToCode) => {
  try {
    if (msg.type === 'export') {
      // Temporary: the zip carries the IR until the Nuxt generator exists.
      const ir = extractDocument()
      send({ type: 'files', name: 'frameport', files: { 'ir.json': JSON.stringify(ir, null, 2) } })
    } else if (msg.type === 'dump') {
      send({ type: 'dump', json: await dumpSelection() })
    }
  } catch (e) {
    send({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
