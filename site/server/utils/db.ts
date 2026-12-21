import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../db/schema'

export const tables = schema

let db: ReturnType<typeof drizzle<typeof schema>> | undefined

// One connection pool per server, opened on first use.
export function useDb() {
  if (!db) {
    const url = useRuntimeConfig().databaseUrl
    if (!url) throw createError({ statusCode: 500, statusMessage: 'NUXT_DATABASE_URL is not set' })
    db = drizzle(postgres(url), { schema, casing: 'snake_case' })
  }
  return db
}
