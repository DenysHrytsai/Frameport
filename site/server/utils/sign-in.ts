import type { H3Event } from 'h3'
import type { RequestEvent } from 'nuxt/server'

// The nuxt-auth-utils providers hand over Nuxt's RequestEvent while its session helpers are typed
// for h3's H3Event; on this server both are the same object, so either is accepted here.
type AnyEvent = H3Event | RequestEvent

// Set by Connect on the Account page (POST /api/account/connect): the account that asked for it.
export const CONNECT_COOKIE = 'connect'

// Every provider ends here, with either a sign in or a method to connect to the open account.
export async function finishSignIn(anyEvent: AnyEvent, profile: Profile) {
  const event = anyEvent as H3Event
  const provider = profile.id.split(':')[0]!
  const connectTo = getCookie(event, CONNECT_COOKIE)
  deleteCookie(event, CONNECT_COOKIE)
  const { user } = await getUserSession(event)
  if (connectTo && connectTo === user?.id) {
    const moved = await connectIdentity(user.id, profile)
    return sendRedirect(event, `/account?connected=${provider}&moved=${moved}`)
  }

  const { name, email, avatar } = profile
  const id = await openAccount(profile)
  // Replace, not merge: switching accounts must leave nothing of the previous one (its picture).
  await replaceUserSession(event, { user: { id, provider, name, email, avatar } })
  // Back to the page that asked for the sign in (the plugin's Connect page), else the welcome.
  const next = getCookie(event, 'next')
  deleteCookie(event, 'next')
  return sendRedirect(event, safeNext(next) ?? '/signed-in')
}

export function failSignIn(anyEvent: AnyEvent, error: unknown) {
  const event = anyEvent as H3Event
  console.error('Sign in failed:', error)
  const connecting = getCookie(event, CONNECT_COOKIE)
  deleteCookie(event, CONNECT_COOKIE)
  return sendRedirect(event, connecting ? '/account?error=1' : '/sign-in?error=1')
}
