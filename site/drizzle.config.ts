import { defineConfig } from 'drizzle-kit'

// drizzle-kit runs outside Nuxt, so it reads .env itself.
process.loadEnvFile?.()

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  casing: 'snake_case',
  dbCredentials: { url: process.env.NUXT_DATABASE_URL ?? '' },
})
