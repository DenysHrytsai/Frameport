// Pages for signed-in people only: everyone else goes to Sign in first.
export default defineNuxtRouteMiddleware((to) => {
  if (!useUserSession().loggedIn.value) return navigateTo({ path: '/sign-in', query: { next: to.fullPath } })
})
