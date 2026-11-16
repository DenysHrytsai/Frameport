// Messages between the plugin main thread (code.ts) and the UI iframe (ui.ts).

export type UiToCode = { type: 'export' } | { type: 'dump' }

export type CodeToUi =
  | { type: 'files'; name: string; files: Record<string, string | Uint8Array> }
  | { type: 'dump'; json: string }
  | { type: 'error'; message: string }
