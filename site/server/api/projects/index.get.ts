import { desc, eq, getTableColumns, sql } from 'drizzle-orm'

// My projects: newest first, each with its latest version's summary.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const db = useDb()
  const { zip: _zip, thumb: _thumb, ...version } = getTableColumns(tables.versions)
  const columns = { ...version, hasThumb: sql<boolean>`${tables.versions.thumb} is not null` }
  const rows = await db
    .selectDistinctOn([tables.projects.updatedAt, tables.projects.id], { project: tables.projects, latest: columns })
    .from(tables.projects)
    .innerJoin(tables.versions, eq(tables.versions.projectId, tables.projects.id))
    .where(eq(tables.projects.userId, user.id))
    .orderBy(desc(tables.projects.updatedAt), tables.projects.id, desc(tables.versions.number))
  return rows.map(({ project, latest }) => ({ ...project, latest }))
})
