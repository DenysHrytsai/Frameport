// Disconnect a sign-in method: it stops opening this account.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  if (!(await disconnectIdentity(user.id, getRouterParam(event, 'id', { decode: true })!)))
    throw createError({ statusCode: 409, statusMessage: 'This is the only way into the account' })
  return sendNoContent(event)
})
