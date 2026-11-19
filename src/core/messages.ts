// Messages between the plugin main thread (src/plugin/code.ts) and the UI iframe (ui/).

import type { LayerInfo } from './inspect.ts'
import type { Issue } from './lint.ts'

export type UiToCode =
  | { type: 'export'; bench?: boolean } // bench: also PNGs of the frames, for scripts/bench.ts
  | { type: 'dump' }
  | { type: 'check' } // re-run the page checks
  | { type: 'focus'; nodeId: string } // select a layer and zoom to it
  | { type: 'resize'; width: number; height: number }

export interface Summary {
  pages: number // routes
  overlays: number
}

export interface SelectedLayer {
  id: string
  name: string
  figmaType: string
  info?: LayerInfo // missing when the layer changed since the last check
  issues: Issue[]
}

export type CodeToUi =
  | { type: 'progress'; message: string }
  | { type: 'files'; name: string; files: Record<string, string | Uint8Array>; warnings: number }
  | { type: 'dump'; json: string }
  | { type: 'error'; message: string }
  | { type: 'check'; issues: Issue[]; summary: Summary | null; error?: string }
  | { type: 'selection'; count: number; layer: SelectedLayer | null }
