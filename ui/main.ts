import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')

// Outside Figma during development: sample data instead of the plugin.
if (import.meta.env.DEV && window.parent === window) void import('./dev-mock.ts')
