import { desc, eq, getTableColumns, sql } from 'drizzle-orm'

// One project with all its versions, newest first; the zips stay in the database.
export default defineEventHandler(async (event) => {
  const project = await requireProject(event)
  const { zip: _zip, thumb: _thumb, ...version } = getTableColumns(tables.versions)
  const columns = { ...version, hasThumb: sql<boolean>`${tables.versions.thumb} is not null` }
  const versions = await useDb()
    .select(columns)
    .from(tables.versions)
    .where(eq(tables.versions.projectId, project.id))
    .orderBy(desc(tables.versions.number))
  return { ...project, versions }
})
