// The plugin's panel is a page with a "null" origin: let it call the routes it needs. It signs
// requests with its token, never with cookies, so allowing every origin gives no one else access.
const PLUGIN_ROUTES = ['/api/plugin/', '/api/projects']

export default defineEventHandler((event) => {
  if (!PLUGIN_ROUTES.some((p) => event.path.startsWith(p))) return
  if (handleCors(event, { origin: '*', methods: ['GET', 'POST', 'DELETE'], allowHeaders: ['authorization', 'content-type'] })) return ''
})
