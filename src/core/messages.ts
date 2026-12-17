// Messages between the plugin main thread (src/plugin/code.ts) and the UI iframe (ui/).

import type { LayerInfo } from './inspect.ts'
import type { Breakpoint } from './ir.ts'
import type { Issue } from './lint.ts'

export type UiToCode =
  // name: the project (package.json, zip); selection: only the selected frames; bench: also PNGs of the frames
  | { type: 'export'; name?: string; selection?: boolean; bench?: boolean }
  | { type: 'dump' }
  | { type: 'preview' } // the project with its images, for the site preview
  | { type: 'check' } // re-run the page checks
  | { type: 'focus'; nodeId: string } // select a layer and zoom to it
  | { type: 'components'; text: string } // the team's components, "Figma name = Component" per line
  | { type: 'resize'; width: number; height: number; save?: boolean } // save: the drag ended

// One route of the project and the frames merged into it, widest first.
export interface PageView {
  route: string
  file: string
  issues: number
  frames: { id: string; name: string; title: string; breakpoint: Breakpoint; width: number }[]
}

export interface OverlayView {
  id: string
  name: string // component name
  frame: string // Figma frame name
  file: string
  issues: number
}

// What the export would produce now: the panel's gallery and code view. Images are placeholders.
export interface ProjectView {
  name: string
  pages: PageView[]
  overlays: OverlayView[]
  files: Record<string, string>
}

export interface SelectedLayer {
  id: string
  name: string
  figmaType: string
  info?: LayerInfo // missing when the layer changed since the last check
  route?: string // the page it is on
  file?: string // the page or overlay file it ends up in
  issues: Issue[]
}

export type CodeToUi =
  | { type: 'progress'; message: string }
  | { type: 'files'; name: string; files: Record<string, string | Uint8Array>; warnings: number }
  | { type: 'dump'; json: string }
  | { type: 'error'; message: string }
  | { type: 'check'; issues: Issue[]; project: ProjectView | null; error?: string }
  | { type: 'thumb'; id: string; png: Uint8Array } // preview of a frame, after a check
  | { type: 'preview'; files: Record<string, string>; assets: Record<string, Uint8Array | string> } // assets: public/…
  | { type: 'selection'; count: number; layer: SelectedLayer | null }
  | { type: 'settings'; components: string } // saved in the file, on start
