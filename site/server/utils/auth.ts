import { createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
export const newToken = () => `fp_${randomBytes(32).toString('base64url')}`

export const bearerToken = (event: H3Event) => getHeader(event, 'authorization')?.match(/^Bearer (\S+)$/)?.[1]

// The person behind the request: the plugin's Bearer token, or the site's session cookie.
export async function requireUser(event: H3Event) {
  const bearer = bearerToken(event)
  if (!bearer) return (await requireUserSession(event)).user
  const [row] = await useDb()
    .select({ id: tables.users.id })
    .from(tables.tokens)
    .innerJoin(tables.users, eq(tables.users.id, tables.tokens.userId))
    .where(eq(tables.tokens.hash, hashToken(bearer)))
  if (!row) throw createError({ statusCode: 401, statusMessage: 'Sign in again' })
  return row
}
