import type { H3Event } from 'h3'
import type { RequestEvent } from 'nuxt/server'
import type { User } from '#auth-utils'

// The nuxt-auth-utils providers hand over Nuxt's RequestEvent while its session helpers are typed
// for h3's H3Event; on this server both are the same object, so either is accepted here.
type AnyEvent = H3Event | RequestEvent

// Every provider ends here: save the account (name and picture may have changed since last time),
// keep the person in the session and show them they are in.
export async function finishSignIn(event: AnyEvent, user: User) {
  const { name, email, avatar } = user
  await useDb()
    .insert(tables.users)
    .values(user)
    .onConflictDoUpdate({ target: tables.users.id, set: { name, email, avatar, signedInAt: new Date() } })
  // Replace, not merge: switching accounts must leave nothing of the previous one (its picture).
  await replaceUserSession(event as H3Event, { user })
  // Back to the page that asked for the sign in (the plugin's Connect page), else the welcome.
  const next = getCookie(event as H3Event, 'next')
  deleteCookie(event as H3Event, 'next')
  return sendRedirect(event as H3Event, safeNext(next) ?? '/signed-in')
}

export function failSignIn(event: AnyEvent, error: unknown) {
  console.error('Sign in failed:', error)
  return sendRedirect(event as H3Event, '/sign-in?error=1')
}
