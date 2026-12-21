import { eq } from 'drizzle-orm'

// Deletes the project and, through the foreign key, every version of it.
export default defineEventHandler(async (event) => {
  const project = await requireProject(event)
  await useDb().delete(tables.projects).where(eq(tables.projects.id, project.id))
  return sendNoContent(event)
})
