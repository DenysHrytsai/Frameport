// Sign in in the plugin starts here with two keys: `key` goes into the browser's address (/plugin),
// `secret` stays in the plugin and picks the token up. The key is the secret's hash, so seeing the
// address isn't enough to take the token, and there is nothing to store.
export default defineEventHandler(() => {
  const secret = newToken()
  return { key: hashToken(secret), secret }
})
