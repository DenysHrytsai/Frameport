// Lets plain `tsc` type-check imports of .vue files (their own <script> is checked by the build).
declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent
  export default component
}
