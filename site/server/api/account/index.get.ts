import { asc, count, desc, eq } from 'drizzle-orm'

// Everything the Account page shows.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const db = useDb()
  const { users, identities, tokens, projects } = tables
  const [[account], methods, plugins, [saved]] = await Promise.all([
    db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, user.id)),
    db
      .select({ id: identities.id, label: identities.label })
      .from(identities)
      .where(eq(identities.userId, user.id))
      .orderBy(asc(identities.createdAt)),
    // The hash names a plugin here; it can't be used as its token.
    db
      .select({ id: tokens.hash, createdAt: tokens.createdAt, usedAt: tokens.usedAt })
      .from(tokens)
      .where(eq(tokens.userId, user.id))
      .orderBy(desc(tokens.createdAt)),
    db.select({ projects: count() }).from(projects).where(eq(projects.userId, user.id)),
  ])
  if (!account) throw createError({ statusCode: 401, statusMessage: 'Sign in again' })
  return { ...account, methods, plugins, projects: saved!.projects }
})
