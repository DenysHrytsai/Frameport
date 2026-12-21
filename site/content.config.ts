import { fileURLToPath } from 'node:url'
import { defineCollection, defineContentConfig } from '@nuxt/content'

// The docs live in the repo's docs/ folder, so GitHub and the site show the same files.
export default defineContentConfig({
  collections: {
    docs: defineCollection({
      type: 'page',
      source: { cwd: fileURLToPath(new URL('../docs', import.meta.url)), include: '*.md', prefix: '/docs' },
    }),
    // Single pages of plain text: privacy and terms.
    pages: defineCollection({ type: 'page', source: '*.md' }),
  },
})
