// The plugin asks every few seconds after opening /plugin, with the secret from POST /api/plugin/start:
// once Connect is pressed, it gets the token, once. Until then, 204.
export default defineEventHandler(async (event) => {
  const secret = bearerToken(event)
  if (!secret) throw createError({ statusCode: 400 })
  const slot = `plugin-login:${hashToken(secret)}`
  const login = await useStorage().getItem<{
    token: string
    name: string
    email: string
    provider: string
    avatar: string | null
    expires: number
  }>(slot)
  if (!login) return setResponseStatus(event, 204)
  await useStorage().removeItem(slot)
  if (login.expires < Date.now()) return setResponseStatus(event, 204)
  const { expires: _, ...account } = login
  return account
})
