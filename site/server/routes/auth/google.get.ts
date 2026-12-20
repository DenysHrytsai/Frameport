export default defineOAuthGoogleEventHandler({
  onSuccess: (event, { user }) =>
    finishSignIn(event, { id: `google:${user.sub}`, name: user.name, email: user.email, avatar: user.picture ?? null }),
  onError: failSignIn,
})
