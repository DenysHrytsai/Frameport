import { eq } from 'drizzle-orm'

// Deletes the account and, through the foreign keys, its projects, sign-in methods and plugin tokens.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  await useDb().delete(tables.users).where(eq(tables.users.id, user.id))
  await clearUserSession(event)
  return sendNoContent(event)
})
