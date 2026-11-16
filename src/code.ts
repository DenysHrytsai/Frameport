import type { CodeToUi, UiToCode } from './messages'

figma.showUI(__html__, { width: 280, height: 140, themeColors: true })

function send(msg: CodeToUi) {
  figma.ui.postMessage(msg)
}

figma.ui.onmessage = (msg: UiToCode) => {
  try {
    if (msg.type === 'export') {
      send({ type: 'files', name: 'frameport', files: { 'hello.txt': 'Hello from Frameport!\n' } })
    }
  } catch (e) {
    send({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
