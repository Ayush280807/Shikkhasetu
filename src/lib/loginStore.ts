/**
 * Where the browser keeps the login. Normally it stays until someone logs out. On a computer that
 * several people use, such as one in a college lab, it is only kept for this tab: closing the tab
 * or the browser ends it, and so does a while without any activity.
 *
 * The team can do more, so its logins also end after a while without activity, on every computer.
 *
 * Browsers can bring a closed tab back with everything it held. So the tab also notes when it was
 * last used and when it was left, and a login that is too old is dropped before anything reads it.
 */
const FLAG = 'shared-device'
const USED = 'last-used'
const LEFT = 'left-at'
const IDLE = 20 * 60_000
/** For the team. All tabs share this time, so working in one of them keeps the others logged in. */
const TEAM = 'team-last-used'
const TEAM_IDLE = 30 * 60_000
/** Loading a page again takes a moment. Whoever comes back later has to log in again. */
const AWAY = 60_000
const isLogin = (name: string) => /^sb-.+-auth-token$/.test(name)

/** Storage can be blocked. Then a login lasts until the page is closed. */
function attempt<T>(action: () => T, otherwise: T): T {
  try {
    return action()
  } catch {
    return otherwise
  }
}

export const isSharedDevice = () => attempt(() => sessionStorage.getItem(FLAG) === 'yes', false)

export const isTeamDevice = () => attempt(() => localStorage.getItem(TEAM) !== null, false)
/** Called as soon as it is known that the person belongs to the team, and while they work. */
export function noteTeamUse() {
  attempt(() => {
    // Scrolling would write many times in a second, and every tab would hear about it.
    if (Date.now() - Number(localStorage.getItem(TEAM)) > 5000)
      localStorage.setItem(TEAM, String(Date.now()))
  }, undefined)
}
export const endTeamUse = () => attempt(() => localStorage.removeItem(TEAM), undefined)

/** Called right before somebody logs in. */
export function setSharedDevice(isShared: boolean) {
  endTeamUse()
  attempt(() => {
    sessionStorage.removeItem(LEFT)
    if (isShared) {
      sessionStorage.setItem(FLAG, 'yes')
      noteUse()
    } else {
      sessionStorage.removeItem(FLAG)
      sessionStorage.removeItem(USED)
    }
  }, undefined)
}

const note = (name: string) =>
  attempt(() => sessionStorage.setItem(name, String(Date.now())), undefined)
export const noteUse = () => note(USED)
export const noteLeaving = () => note(LEFT)
export const noteReturn = () => attempt(() => sessionStorage.removeItem(LEFT), undefined)

const isSharedOver = () =>
  isSharedDevice() &&
  attempt(() => {
    const since = (name: string) => Date.now() - Number(sessionStorage.getItem(name))
    return since(USED) >= IDLE || (sessionStorage.getItem(LEFT) !== null && since(LEFT) >= AWAY)
  }, true)
const isTeamOver = () =>
  isTeamDevice() &&
  attempt(() => Date.now() - Number(localStorage.getItem(TEAM)) >= TEAM_IDLE, true)

/** True when a login on a shared computer, or one of the team, has to end. */
export const isLoginOver = () => isSharedOver() || isTeamOver()

export const hasLogin = () =>
  attempt(() => [...Object.keys(sessionStorage), ...Object.keys(localStorage)].some(isLogin), false)

export function forgetLogin() {
  endTeamUse()
  for (const store of ['sessionStorage', 'localStorage'] as const)
    attempt(() => {
      for (const name of Object.keys(window[store]))
        if (name.startsWith('sb-')) window[store].removeItem(name)
    }, undefined)
}

// This runs before the sign-in client exists, so nothing can use an old login first.
if (isLoginOver()) forgetLogin()

/** The storage of the sign-in client. Links from emails open in a new tab, so their part is shared. */
export const loginStore = {
  getItem: (name: string) =>
    attempt(() => sessionStorage.getItem(name) ?? localStorage.getItem(name), null),
  setItem(name: string, value: string) {
    attempt(() => {
      const here = isLogin(name) && isSharedDevice()
      if (here) localStorage.removeItem(name)
      else sessionStorage.removeItem(name)
      window[here ? 'sessionStorage' : 'localStorage'].setItem(name, value)
    }, undefined)
  },
  removeItem(name: string) {
    attempt(() => {
      sessionStorage.removeItem(name)
      localStorage.removeItem(name)
    }, undefined)
  },
}
