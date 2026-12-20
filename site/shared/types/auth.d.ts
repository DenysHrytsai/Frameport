// What the session keeps about the signed-in person, whichever provider they used.
declare module '#auth-utils' {
  interface User {
    /** Provider and its id, e.g. "github:123". */
    id: string
    name: string
    email: string
    avatar: string | null
  }
}

export {}
