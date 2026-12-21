// The plugin's preview (ui/preview), as the project pages use it.
declare module '#preview/compile' {
  export type PreviewPayload = Record<string, unknown>
  export function compileProject(files: Record<string, string>): PreviewPayload
}

declare module '#preview/PreviewFrame.vue' {
  import type { DefineComponent } from 'vue'

  const PreviewFrame: DefineComponent<{
    payload: Record<string, unknown>
    assets: Record<string, Uint8Array | string>
    width: number
    zoom: number
    path: string
  }>
  export default PreviewFrame
}
