// Pages for signed-in people only: everyone else goes to Sign in first.
export default defineNuxtRouteMiddleware(() => {
  if (!useUserSession().loggedIn.value) return navigateTo('/sign-in')
})
