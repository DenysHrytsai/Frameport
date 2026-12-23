import { and, eq, inArray } from 'drizzle-orm'

// Who a provider says the person is; the id is "provider:id", e.g. "github:123".
export interface Profile {
  id: string
  name: string
  email: string
  avatar: string | null
}

// The account this sign-in method opens, made on its first use. Accounts are never matched by
// email: two providers with the same address may belong to different people.
export function openAccount({ id, name, email, avatar }: Profile) {
  return useDb().transaction(async (tx) => {
    const [known] = await tx.select().from(tables.identities).where(eq(tables.identities.id, id))
    const label = email || name
    if (known) {
      await tx.update(tables.identities).set({ label }).where(eq(tables.identities.id, id))
      // Name and picture may have changed since last time.
      await tx.update(tables.users).set({ name, email, avatar, signedInAt: new Date() }).where(eq(tables.users.id, known.userId))
      return known.userId
    }
    const userId = crypto.randomUUID()
    await tx.insert(tables.users).values({ id: userId, name, email, avatar })
    await tx.insert(tables.identities).values({ id, userId, label })
    return userId
  })
}

// Connect on the Account page: the method opens this account from now on. If it had an account of its
// own, everything in it moves here and that account goes. Returns how many projects moved.
export function connectIdentity(userId: string, { id, name, email }: Profile) {
  return useDb().transaction(async (tx) => {
    const [known] = await tx.select().from(tables.identities).where(eq(tables.identities.id, id))
    if (!known) {
      await tx.insert(tables.identities).values({ id, userId, label: email || name })
      return 0
    }
    const from = known.userId
    if (from === userId) return 0

    // Both rows stay locked to the end: an export saved meanwhile waits, so deleting the old account
    // can't take a new project with it. Always in the same order, so two merges can't deadlock.
    const locked = await tx
      .select({ id: tables.users.id })
      .from(tables.users)
      .where(inArray(tables.users.id, [from, userId]))
      .orderBy(tables.users.id)
      .for('update')
    if (locked.length < 2) throw new Error('One of the accounts is gone')

    // A name is used once per account: "shop" becomes "shop (2)" if both have one.
    const all = await tx
      .select()
      .from(tables.projects)
      .where(inArray(tables.projects.userId, [from, userId]))
    const names = new Set(all.map((p) => p.name))
    const mine = new Set(all.filter((p) => p.userId === userId).map((p) => p.name))
    const moving = all.filter((p) => p.userId === from)
    for (const p of moving) {
      if (!mine.has(p.name)) continue
      let n = 2
      while (names.has(`${p.name} (${n})`)) n++
      const free = `${p.name} (${n})`
      names.add(free)
      await tx.update(tables.projects).set({ name: free }).where(eq(tables.projects.id, p.id))
    }
    for (const table of [tables.projects, tables.tokens, tables.identities])
      await tx.update(table).set({ userId }).where(eq(table.userId, from))
    await tx.delete(tables.users).where(eq(tables.users.id, from))
    return moving.length
  })
}

// False when it is the only method left: without one nobody could get back in.
export function disconnectIdentity(userId: string, id: string) {
  return useDb().transaction(async (tx) => {
    // The lock keeps two disconnects at once from removing the last two.
    await tx.select({ id: tables.users.id }).from(tables.users).where(eq(tables.users.id, userId)).for('update')
    const own = await tx.select({ id: tables.identities.id }).from(tables.identities).where(eq(tables.identities.userId, userId))
    if (own.length < 2) return false
    await tx.delete(tables.identities).where(and(eq(tables.identities.id, id), eq(tables.identities.userId, userId)))
    return true
  })
}
