// The plugin asks every few seconds after opening /plugin: once Connect is pressed, it gets the
// token, once. Until then, 204.
export default defineEventHandler(async (event) => {
  const key = getQuery(event).key
  if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key)) throw createError({ statusCode: 400 })
  const login = await useStorage().getItem<{ token: string; name: string; provider: string; expires: number }>(`plugin-login:${key}`)
  if (!login) return setResponseStatus(event, 204)
  await useStorage().removeItem(`plugin-login:${key}`)
  if (login.expires < Date.now()) return setResponseStatus(event, 204)
  return { token: login.token, name: login.name, provider: login.provider }
})
