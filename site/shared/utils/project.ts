import { z } from 'zod'

// Names come from layers, and a text layer is named after its whole text: a long one is cut, not refused.
// Postgres takes neither half an emoji (from the cut) nor a zero character.
const text = (max: number) => z.string().transform((s) => s.slice(0, max).toWellFormed().replaceAll('\0', ''))

// What the plugin sends with each export, next to the zip: enough for the project page
// (page list, overlays, warnings) without unpacking it.
export const versionMetaSchema = z.object({
  file: text(200).optional(), // the Figma file it came from
  pages: z.array(z.object({ name: text(200), route: z.string().max(200) })).max(500),
  overlays: z.array(text(200)).max(500),
  warnings: z
    .array(
      z.object({
        group: z.string().max(40),
        message: text(1000),
        layer: text(200),
        page: z.string().max(200).optional(),
      }),
    )
    .max(2000),
})

export type VersionMeta = z.infer<typeof versionMetaSchema>
