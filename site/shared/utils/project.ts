import { z } from 'zod'

// What the plugin sends with each export, next to the zip: enough for the project page
// (page list, overlays, warnings) without unpacking it.
export const versionMetaSchema = z.object({
  file: z.string().max(200).optional(), // the Figma file it came from
  pages: z.array(z.object({ name: z.string().max(200), route: z.string().max(200) })).max(500),
  overlays: z.array(z.string().max(200)).max(500),
  warnings: z
    .array(
      z.object({
        group: z.string().max(40),
        message: z.string().max(1000),
        layer: z.string().max(200),
        page: z.string().max(200).optional(),
      }),
    )
    .max(2000),
})

export type VersionMeta = z.infer<typeof versionMetaSchema>
