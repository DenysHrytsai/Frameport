import { customType, integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'

// The zip itself sits in the row: exports are a few megabytes, and one database is all there is to run.
// ponytail: move zips to object storage (S3, R2) if there are many users or big exports.
const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

const createdAt = () => timestamp({ withTimezone: true }).defaultNow().notNull()

// One row per account. The id means nothing on its own (older accounts have their first sign-in
// method's id here): how people get in is in `identities`.
export const users = pgTable('users', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull(),
  avatar: text(),
  createdAt: createdAt(),
  signedInAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
})

// The sign-in methods of an account: each Figma, GitHub or Google account opens exactly one.
export const identities = pgTable('identities', {
  id: text().primaryKey(), // "provider:id", e.g. "github:123"
  userId: text()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  label: text().notNull(), // the email, or the name when the provider gives none
  createdAt: createdAt(),
})

// The Figma plugin's sign-in: a long random token the plugin sends as "Authorization: Bearer".
// Only its SHA-256 is kept, so a leaked database gives no working tokens.
export const tokens = pgTable('tokens', {
  hash: text().primaryKey(),
  userId: text()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  usedAt: timestamp({ withTimezone: true }), // the last export saved with it
})

// A project is the export name: saving under the same name again adds a version.
export const projects = pgTable(
  'projects',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique().on(t.userId, t.name)],
)

export const versions = pgTable(
  'versions',
  {
    id: uuid().primaryKey().defaultRandom(),
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    number: integer().notNull(),
    zip: bytea().notNull(),
    size: integer().notNull(),
    // A PNG of the home page from the plugin, for the project card; older exports have none.
    thumb: bytea(),
    meta: jsonb().$type<VersionMeta>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.projectId, t.number)],
)
