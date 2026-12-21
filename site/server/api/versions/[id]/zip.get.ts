// The export of one version, as the plugin made it.
export default defineEventHandler(async (event) => {
  const row = await requireVersion(event, 'zip')
  const file = `${row.name.replace(/[^\w.-]+/g, '-')}-v${row.number}.zip`
  setResponseHeaders(event, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${file}"` })
  return row.data
})
