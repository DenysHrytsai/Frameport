export default defineOAuthGoogleEventHandler({
  // Always ask which account: with one signed in, Google would silently take it.
  config: { authorizationParams: { prompt: 'select_account' } },
  onSuccess: (event, { user }) =>
    finishSignIn(event, { id: `google:${user.sub}`, name: user.name, email: user.email, avatar: user.picture ?? null }),
  onError: failSignIn,
})
