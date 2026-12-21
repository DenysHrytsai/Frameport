// A path on this site to return to after signing in; anything else (another site, "//evil") is dropped.
export function safeNext(next: unknown) {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : undefined
}
