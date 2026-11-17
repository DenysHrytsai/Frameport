// The plugin UI (ui/): Vue + Tailwind, built into one self-contained dist/ui.html,
// because Figma loads a plugin's UI from a single HTML file.
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  root: 'ui',
  plugins: [vue(), tailwindcss(), viteSingleFile()],
  build: {
    outDir: '../dist',
    emptyOutDir: false, // dist/code.js is built by esbuild (build.mjs)
    rollupOptions: { input: 'ui/ui.html' },
  },
})
