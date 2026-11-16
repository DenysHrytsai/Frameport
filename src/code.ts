import { dumpSelection } from './dump'
import type { CodeToUi, UiToCode } from './messages'

figma.showUI(__html__, { width: 280, height: 180, themeColors: true })

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

figma.ui.onmessage = async (msg: UiToCode) => {
  try {
    if (msg.type === 'export') {
      send({ type: 'files', name: 'frameport', files: { 'hello.txt': 'Hello from Frameport!\n' } })
    } else if (msg.type === 'dump') {
      send({ type: 'dump', json: await dumpSelection() })
    }
  } catch (e) {
    send({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
