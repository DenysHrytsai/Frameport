import { z } from 'zod'

const bodySchema = z.object({ provider: z.enum(['figma', 'github', 'google']) })

// Connect on the Account page, a plain form: remember which account asked, then leave for the
// provider. A POST, because the session cookie isn't sent with one from another site.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { provider } = await readValidatedBody(event, bodySchema.parse)
  setCookie(event, CONNECT_COOKIE, user.id, { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', maxAge: 600 })
  return sendRedirect(event, `/auth/${provider}?connect`, 303)
})
