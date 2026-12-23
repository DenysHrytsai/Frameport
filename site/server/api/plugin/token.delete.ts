import { eq } from 'drizzle-orm'

// Sign out in the plugin: the token stops working.
export default defineEventHandler(async (event) => {
  const bearer = bearerToken(event)
  if (bearer)
    await useDb()
      .delete(tables.tokens)
      .where(eq(tables.tokens.hash, hashToken(bearer)))
  setResponseStatus(event, 204)
})
