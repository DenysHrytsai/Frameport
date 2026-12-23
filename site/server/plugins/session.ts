import { eq } from 'drizzle-orm'

// The session lives in a cookie, so a deleted (or merged) account would stay signed in on the
// person's other browsers. Every page load asks for the session: end it there.
export default defineNitroPlugin(() => {
  sessionHooks.hook('fetch', async (session, event) => {
    if (!session.user) return
    const [found] = await useDb().select({ id: tables.users.id }).from(tables.users).where(eq(tables.users.id, session.user.id))
    if (!found) await clearUserSession(event)
  })
})
