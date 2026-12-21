// The card picture of one version. A version never changes, so the browser may keep it.
export default defineEventHandler(async (event) => {
  const row = await requireVersion(event, 'thumb')
  if (!row.data) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setResponseHeaders(event, { 'content-type': 'image/png', 'cache-control': 'private, max-age=31536000, immutable' })
  return row.data
})
