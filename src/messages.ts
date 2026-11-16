// Messages between the plugin main thread (code.ts) and the UI iframe (ui.ts).

export type UiToCode = { type: 'export' }

export type CodeToUi =
  | { type: 'files'; name: string; files: Record<string, string | Uint8Array> }
  | { type: 'error'; message: string }
