import { and, eq } from 'drizzle-orm'

// The export of one version, as the plugin made it.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const id = await readId(event)
  const [row] = await useDb()
    .select({ zip: tables.versions.zip, number: tables.versions.number, name: tables.projects.name })
    .from(tables.versions)
    .innerJoin(tables.projects, eq(tables.projects.id, tables.versions.projectId))
    .where(and(eq(tables.versions.id, id), eq(tables.projects.userId, user.id)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const file = `${row.name.replace(/[^\w.-]+/g, '-')}-v${row.number}.zip`
  setResponseHeaders(event, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${file}"` })
  return row.zip
})
