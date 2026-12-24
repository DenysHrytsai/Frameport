// Messages between the plugin main thread (src/plugin/code.ts) and the UI iframe (ui/).

import type { LayerInfo } from './inspect.ts'
import type { Breakpoint } from './ir.ts'
import type { Issue } from './lint.ts'

export type UiToCode =
  // name: the project (package.json, zip); selection: only the selected frames; bench: also PNGs of the frames
  // save: also what My projects on the site needs (meta, thumb)
  | { type: 'export'; name?: string; selection?: boolean; bench?: boolean; save?: boolean }
  | { type: 'dump' }
  | { type: 'preview' } // the project with its images, for the site preview
  | { type: 'check' } // re-run the page checks
  | { type: 'focus'; nodeId: string } // select a layer and zoom to it
  | { type: 'components'; text: string } // the team's components, "Figma name = Component" per line
  | { type: 'resize'; width: number; height: number; save?: boolean } // save: the drag ended
  | { type: 'account'; account: Account | null } // keep (or forget, on sign out) the site account

// The Frameport site account the plugin saves exports to; save: the Save to My projects switch.
export interface Account {
  token: string
  name: string
  email?: string // missing for accounts saved before it was kept
  provider: string // figma, github or google: the account it was signed in with
  avatar?: string | null // the photo as a data URL; none: initials
  save: boolean
}

// What the site's My projects keeps with each saved export (site/shared/utils/project.ts checks it).
export interface SaveMeta {
  file: string
  pages: { name: string; route: string }[]
  overlays: string[]
  warnings: { group: string; message: string; layer: string; page?: string }[]
}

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
  | {
      type: 'files'
      name: string
      files: Record<string, string | Uint8Array>
      warnings: number
      save?: { meta: SaveMeta; thumb?: Uint8Array } // when the export asked for it
    }
  | { type: 'dump'; json: string }
  | { type: 'error'; message: string }
  | { type: 'check'; issues: Issue[]; project: ProjectView | null; error?: string }
  | { type: 'thumb'; id: string; png: Uint8Array } // preview of a frame, after a check
  | { type: 'preview'; files: Record<string, string>; assets: Record<string, Uint8Array | string> } // assets: public/…
  | { type: 'selection'; count: number; layer: SelectedLayer | null }
  | { type: 'settings'; components: string } // saved in the file, on start
  | { type: 'account'; account: Account | null } // kept on this computer, on start
