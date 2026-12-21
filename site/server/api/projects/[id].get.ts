import { desc, eq, getTableColumns } from 'drizzle-orm'

// One project with all its versions, newest first; the zips stay in the database.
export default defineEventHandler(async (event) => {
  const project = await requireProject(event)
  const { zip: _zip, ...columns } = getTableColumns(tables.versions)
  const versions = await useDb()
    .select(columns)
    .from(tables.versions)
    .where(eq(tables.versions.projectId, project.id))
    .orderBy(desc(tables.versions.number))
  return { ...project, versions }
})
