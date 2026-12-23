const PREFIX = 'shikkhasetu-'

/** Small values of the signed-in person, kept in this browser. Storage can be full or blocked. */
export const browserStore = {
  get(name: string) {
    try {
      return localStorage.getItem(PREFIX + name)
    } catch {
      return null
    }
  },
  set(name: string, value: string) {
    try {
      localStorage.setItem(PREFIX + name, value)
    } catch {
      // The page still works. The value is only gone after closing it.
    }
  },
  remove(name: string) {
    try {
      localStorage.removeItem(PREFIX + name)
    } catch {
      // Nothing was stored.
    }
  },
  /**
   * On a shared computer, the next person must not find anything of this person. The marks on
   * public papers stay, because they belong to the browser and also work without an account.
   */
  clear() {
    try {
      for (const name of Object.keys(localStorage))
        if (name.startsWith(PREFIX) && !name.startsWith(`${PREFIX}revised-`))
          localStorage.removeItem(name)
    } catch {
      // Nothing was stored.
    }
  },
}
