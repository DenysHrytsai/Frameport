import { and, eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { z } from 'zod'

// Route ids are uuids; anything else is a project that doesn't exist, not a database error.
const idSchema = z.object({ id: z.uuid() })

export async function readId(event: H3Event) {
  const params = idSchema.safeParse(getRouterParams(event))
  if (!params.success) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return params.data.id
}

// The signed-in person's project, or 404 for a project of someone else.
export async function requireProject(event: H3Event) {
  const { user } = await requireUserSession(event)
  const id = await readId(event)
  const [project] = await useDb()
    .select()
    .from(tables.projects)
    .where(and(eq(tables.projects.id, id), eq(tables.projects.userId, user.id)))
  if (!project) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return project
}

// One file of the signed-in person's version (the zip or the thumb), with its project's name.
export async function requireVersion(event: H3Event, file: 'zip' | 'thumb') {
  const { user } = await requireUserSession(event)
  const id = await readId(event)
  const [row] = await useDb()
    .select({ data: tables.versions[file], number: tables.versions.number, name: tables.projects.name })
    .from(tables.versions)
    .innerJoin(tables.projects, eq(tables.projects.id, tables.versions.projectId))
    .where(and(eq(tables.versions.id, id), eq(tables.projects.userId, user.id)))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return row
}
