// nuxt-auth-utils has no Figma provider, so this is the OAuth 2 flow by hand
// (https://www.figma.com/developers/api#oauth2): send the person to Figma, then swap the
// code it returns for a token and read who they are from /v1/me.
import { withQuery } from 'ufo'

const STATE_COOKIE = 'figma-oauth-state'

export default defineEventHandler(async (event) => {
  // nuxt-auth-utils types `oauth` for its own providers only.
  const { clientId, clientSecret } = (useRuntimeConfig(event).oauth as unknown as { figma: { clientId: string; clientSecret: string } })
    .figma
  if (!clientId || !clientSecret) return failSignIn(event, new Error('NUXT_OAUTH_FIGMA_CLIENT_ID or _SECRET is not set'))

  const redirectUri = `${getRequestURL(event).origin}/auth/figma`
  const query = getQuery(event)
  if (query.error) return failSignIn(event, new Error(`Figma: ${query.error}`))

  if (!query.code) {
    const state = crypto.randomUUID()
    setCookie(event, STATE_COOKIE, state, { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', maxAge: 600 })
    return sendRedirect(
      event,
      withQuery('https://www.figma.com/oauth', {
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'current_user:read',
        state,
        response_type: 'code',
      }),
    )
  }

  const expected = getCookie(event, STATE_COOKIE)
  deleteCookie(event, STATE_COOKIE)
  if (!expected || query.state !== expected) return failSignIn(event, new Error('Figma: state does not match'))

  try {
    const { access_token } = await $fetch<{ access_token: string }>('https://api.figma.com/v1/oauth/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}` },
      body: new URLSearchParams({ redirect_uri: redirectUri, code: String(query.code), grant_type: 'authorization_code' }),
    })
    const me = await $fetch<{ id: string; handle: string; email: string; img_url?: string }>('https://api.figma.com/v1/me', {
      headers: { Authorization: `Bearer ${access_token}` },
    })
    return finishSignIn(event, { id: `figma:${me.id}`, name: me.handle, email: me.email, avatar: me.img_url || null })
  } catch (error) {
    return failSignIn(event, error)
  }
})
