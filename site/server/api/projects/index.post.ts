import { eq, max, sql } from 'drizzle-orm'
import { z } from 'zod'

// ponytail: one cap for every export; raise it (and the body limit of the host) for big image sets.
const MAX_ZIP_MB = 100
const MAX_THUMB = 1024 * 1024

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
  const parts = (await readMultipartFormData(event)) ?? []
  const field = (name: string) => parts.find((p) => p.name === name)
  const fields = fieldsSchema.safeParse({ name: field('name')?.data.toString(), meta: field('meta')?.data.toString() })
  const zip = field('zip')?.data
  // Optional; a PNG starts with 0x89 'PNG'.
  const thumb = field('thumb')?.data
  const thumbOk = !thumb || (thumb.length <= MAX_THUMB && thumb.readUInt32BE(0) === 0x89504e47)
  // A zip starts with "PK".
  if (!fields.success || !thumbOk || !zip || zip.length < 4 || zip.readUInt16LE(0) !== 0x4b50)
    throw createError({ statusCode: 400, statusMessage: 'Send name, meta and a zip' })
  // The plugin shows this text as is.
  if (zip.length > MAX_ZIP_MB * 1024 * 1024) throw createError({ statusCode: 413, statusMessage: `the zip is over ${MAX_ZIP_MB} MB` })

  return useDb().transaction(async (tx) => {
    const [project] = await tx
      .insert(tables.projects)
      .values({ userId: user.id, name: fields.data.name })
      .onConflictDoUpdate({ target: [tables.projects.userId, tables.projects.name], set: { updatedAt: sql`now()` } })
      .returning()
    // The upsert above locks the project row, so two saves at once can't take the same number.
    const [last] = await tx
      .select({ number: max(tables.versions.number) })
      .from(tables.versions)
      .where(eq(tables.versions.projectId, project!.id))
    const [version] = await tx
      .insert(tables.versions)
      .values({ projectId: project!.id, number: (last?.number ?? 0) + 1, zip, size: zip.length, thumb, meta: fields.data.meta })
      .returning({ id: tables.versions.id, number: tables.versions.number })
    setResponseStatus(event, 201)
    return { projectId: project!.id, version: version! }
  })
})
