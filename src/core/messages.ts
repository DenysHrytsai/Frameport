// Messages between the plugin main thread (code.ts) and the UI iframe (ui.ts).

export type UiToCode = { type: 'export' } | { type: 'dump' }

export type CodeToUi =
  | { type: 'progress'; message: string }
  | { type: 'files'; name: string; files: Record<string, string | Uint8Array>; warnings: number }
  | { type: 'dump'; json: string }
  | { type: 'error'; message: string }
