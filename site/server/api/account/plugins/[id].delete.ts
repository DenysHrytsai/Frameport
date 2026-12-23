import { and, eq } from 'drizzle-orm'

// Disconnect a plugin: its token stops working and it asks to sign in again.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  await useDb()
    .delete(tables.tokens)
    .where(and(eq(tables.tokens.hash, getRouterParam(event, 'id')!), eq(tables.tokens.userId, user.id)))
  return sendNoContent(event)
})
