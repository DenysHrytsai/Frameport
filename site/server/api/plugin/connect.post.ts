import { z } from 'zod'

// The Connect button on /plugin: a new token for the signed-in person, waiting under the key
// from the address until the plugin picks it up with its secret (GET /api/plugin/token). Unclaimed, it expires.
const LOGIN_TTL = 10 * 60 * 1000
const bodySchema = z.object({ key: z.string().regex(/^[0-9a-f]{64}$/) })

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { key } = await readValidatedBody(event, bodySchema.parse)
  const token = newToken()
  await useDb()
    .insert(tables.tokens)
    .values({ hash: hashToken(token), userId: user.id })
  // ponytail: in-memory, one server; a shared store (Redis) if the site runs on several.
  await useStorage().setItem(`plugin-login:${key}`, {
    token,
    name: user.name,
    email: user.email,
    provider: user.id.split(':')[0],
    avatar: await avatarDataUrl(user.avatar),
    expires: Date.now() + LOGIN_TTL,
  })
  setResponseStatus(event, 204)
})
