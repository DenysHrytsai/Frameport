import { desc, eq, getTableColumns } from 'drizzle-orm'

// My projects: newest first, each with its latest version's summary.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const db = useDb()
  const { zip: _zip, ...version } = getTableColumns(tables.versions)
  const rows = await db
    .selectDistinctOn([tables.projects.updatedAt, tables.projects.id], { project: tables.projects, latest: version })
    .from(tables.projects)
    .innerJoin(tables.versions, eq(tables.versions.projectId, tables.projects.id))
    .where(eq(tables.projects.userId, user.id))
    .orderBy(desc(tables.projects.updatedAt), tables.projects.id, desc(tables.versions.number))
  return rows.map(({ project, latest }) => ({ ...project, latest }))
})
