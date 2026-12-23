export default defineOAuthGitHubEventHandler({
  config: { emailRequired: true, authorizationParams: { prompt: 'select_account' } },
  onSuccess: (event, { user }) =>
    finishSignIn(event, { id: `github:${user.id}`, name: user.name || user.login, email: user.email ?? '', avatar: user.avatar_url }),
  onError: failSignIn,
})
