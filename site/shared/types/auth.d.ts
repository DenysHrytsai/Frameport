// What the session keeps about the signed-in person, whichever provider they used.
declare module '#auth-utils' {
  interface User {
    /** The account's id in the database. */
    id: string
    /** What they signed in with: figma, github or google. */
    provider: string
    name: string
    email: string
    avatar: string | null
  }
}

export {}
