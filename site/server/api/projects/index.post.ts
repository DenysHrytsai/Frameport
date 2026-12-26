import { eq, max, sql, sum } from 'drizzle-orm'
import { z } from 'zod'

// ponytail: one cap for every export; raise it (and the body limit of the host) for big image sets.
const MB = 1024 * 1024
const MAX_ZIP = 150 * MB
// All the exports of one account together: anyone can sign in, and the disk of the server is shared.
const MAX_ACCOUNT = 1024 * MB

const fieldsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  meta: z.string().transform((s, ctx) => {
    try {
      return versionMetaSchema.parse(JSON.parse(s))
    } catch {
      ctx.addIssue({ code: 'custom', message: 'meta is not valid' })
      return z.NEVER
    }
  }),
})

// An export from the plugin: multipart with name, meta (JSON), zip and an optional thumb (PNG). Saving under a name the
// person already has adds the next version of that project.
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  // The plugin shows this text as is. Checked by the header first, so a huge body isn't read at all.
  const tooBig = () => createError({ statusCode: 413, statusMessage: `the zip is over ${MAX_ZIP / MB} MB` })
  if (Number(getHeader(event, 'content-length')) > MAX_ZIP + 2 * MB) throw tooBig()
  // Not readMultipartFormData: it keeps every byte as an array item and breaks at about 100 MB.
  const form = await readFormData(event)
  const bytes = async (name: string) => {
    const part = form.get(name)
    return part instanceof Blob ? Buffer.from(await part.arrayBuffer()) : undefined
  }
  const fields = fieldsSchema.safeParse({ name: form.get('name'), meta: form.get('meta') })
  const zip = await bytes('zip')
  // Optional; a PNG starts with 0x89 'PNG'.
  const thumb = await bytes('thumb')
  const thumbOk = !thumb || (thumb.length >= 4 && thumb.length <= MB && thumb.readUInt32BE(0) === 0x89504e47)
  // A zip starts with "PK".
  if (!fields.success || !thumbOk || !zip || zip.length < 4 || zip.readUInt16LE(0) !== 0x4b50)
    throw createError({ statusCode: 400, statusMessage: 'Send name, meta and a zip' })
  if (zip.length > MAX_ZIP) throw tooBig()

  return useDb().transaction(async (tx) => {
    // The lock makes a second save of this account wait, so two at once can't both fit into the last free space.
    await tx.select({ id: tables.users.id }).from(tables.users).where(eq(tables.users.id, user.id)).for('no key update')
    const [used] = await tx
      .select({ size: sum(tables.versions.size).mapWith(Number) })
      .from(tables.versions)
      .innerJoin(tables.projects, eq(tables.projects.id, tables.versions.projectId))
      .where(eq(tables.projects.userId, user.id))
    if ((used?.size ?? 0) + zip.length > MAX_ACCOUNT)
      throw createError({ statusCode: 413, statusMessage: 'your 1 GB is full, delete old projects on the site to make room' })
    const [project] = await tx
      .insert(tables.projects)
      .values({ userId: user.id, name: fields.data.name })
      .onConflictDoUpdate({ target: [tables.projects.userId, tables.projects.name], set: { updatedAt: sql`now()` } })
      .returning()
    // In parts, joined in the database: as one value a big zip takes several times its size in memory here.
    await tx.execute(sql`create temp table zip_parts (n int, data bytea) on commit drop`)
    for (let at = 0; at < zip.length; at += 8 * MB)
      await tx.execute(sql`insert into zip_parts values (${at}::int, ${zip.subarray(at, at + 8 * MB)}::bytea)`)
    // The upsert above locks the project row, so two saves at once can't take the same number.
    const [last] = await tx
      .select({ number: max(tables.versions.number) })
      .from(tables.versions)
      .where(eq(tables.versions.projectId, project!.id))
    const [version] = await tx
      .insert(tables.versions)
      .values({
        projectId: project!.id,
        number: (last?.number ?? 0) + 1,
        zip: sql`(select string_agg(data, ''::bytea order by n) from zip_parts)`,
        size: zip.length,
        thumb,
        meta: fields.data.meta,
      })
      .returning({ id: tables.versions.id, number: tables.versions.number })
    setResponseStatus(event, 201)
    return { projectId: project!.id, version: version! }
  })
})
