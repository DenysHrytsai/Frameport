// Connect leaves for the provider through /auth/…?connect. Any other start is a plain sign in: drop
// a Connect that was never finished, so it can't merge the account signed in with now.
export default defineEventHandler((event) => {
  const { pathname, searchParams } = getRequestURL(event)
  if (pathname.startsWith('/auth/') && !['connect', 'code', 'error'].some((p) => searchParams.has(p))) deleteCookie(event, CONNECT_COOKIE)
})
