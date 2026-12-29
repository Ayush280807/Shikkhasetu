import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  forgetLogin,
  hasLogin,
  isLoginOver,
  isSharedDevice,
  loginStore,
  noteLeaving,
  noteReturn,
  noteTeamUse,
  setSharedDevice,
} from './loginStore'

const login = 'sb-project-auth-token'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('the login in the browser', () => {
  it('stays on the own device', () => {
    loginStore.setItem(login, 'mine')
    expect(localStorage.getItem(login)).toBe('mine')
    expect(sessionStorage.getItem(login)).toBeNull()
    expect(loginStore.getItem(login)).toBe('mine')
    expect(hasLogin()).toBe(true)
  })

  it('is only kept for this tab on a shared computer, and replaces an older one', () => {
    loginStore.setItem(login, 'old')
    setSharedDevice(true)
    expect(isSharedDevice()).toBe(true)
    loginStore.setItem(login, 'new')
    expect(localStorage.getItem(login)).toBeNull()
    expect(loginStore.getItem(login)).toBe('new')
    // Closing the tab does this.
    sessionStorage.clear()
    expect(hasLogin()).toBe(false)
  })

  it('is dropped when a closed tab of a shared computer is brought back later', async () => {
    vi.useFakeTimers()
    setSharedDevice(true)
    loginStore.setItem(login, 'short')
    noteLeaving()
    vi.advanceTimersByTime(5_000)
    expect(isLoginOver(), 'loading the page again').toBe(false)
    vi.advanceTimersByTime(60_000)
    expect(isLoginOver()).toBe(true)
    // The browser restores the tab with everything it held, and the page starts from the beginning.
    vi.resetModules()
    await import('./loginStore')
    expect(hasLogin()).toBe(false)
  })

  it('ends after 20 minutes without use, also when the page was loaded again in between', () => {
    vi.useFakeTimers()
    setSharedDevice(true)
    noteLeaving()
    noteReturn()
    vi.advanceTimersByTime(19 * 60_000)
    expect(isLoginOver()).toBe(false)
    vi.advanceTimersByTime(60_000)
    expect(isLoginOver()).toBe(true)
  })

  it('never ends by itself on the own device', async () => {
    vi.useFakeTimers()
    loginStore.setItem(login, 'long')
    noteLeaving()
    vi.advanceTimersByTime(30 * 24 * 60 * 60_000)
    expect(isLoginOver()).toBe(false)
    vi.resetModules()
    await import('./loginStore')
    expect(hasLogin()).toBe(true)
  })

  it('of the team ends after 30 minutes without use, also when the browser was closed', async () => {
    vi.useFakeTimers()
    loginStore.setItem(login, 'team')
    noteTeamUse()
    vi.advanceTimersByTime(29 * 60_000)
    expect(isLoginOver()).toBe(false)
    noteTeamUse()
    vi.advanceTimersByTime(29 * 60_000)
    expect(isLoginOver(), 'used in between, in any tab').toBe(false)
    vi.advanceTimersByTime(60_000)
    expect(isLoginOver()).toBe(true)
    vi.resetModules()
    await import('./loginStore')
    expect(hasLogin()).toBe(false)
    expect(isLoginOver(), 'the next person starts fresh').toBe(false)
  })

  it('moves back when the same person stays logged in the next time', () => {
    setSharedDevice(true)
    loginStore.setItem(login, 'short')
    setSharedDevice(false)
    loginStore.setItem(login, 'long')
    expect(sessionStorage.getItem(login)).toBeNull()
    expect(localStorage.getItem(login)).toBe('long')
  })

  it('keeps the other half of an email link where a new tab finds it', () => {
    setSharedDevice(true)
    loginStore.setItem(`${login}-code-verifier`, 'secret')
    expect(localStorage.getItem(`${login}-code-verifier`)).toBe('secret')
  })

  it('leaves nothing behind after logging out', () => {
    loginStore.setItem(login, 'long')
    loginStore.removeItem(login)
    expect(hasLogin()).toBe(false)
    localStorage.setItem(login, 'one')
    sessionStorage.setItem(login, 'two')
    localStorage.setItem('theme', 'dark')
    forgetLogin()
    expect(hasLogin()).toBe(false)
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('never breaks the page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    setSharedDevice(true)
    loginStore.setItem(login, 'x')
    expect(loginStore.getItem(login)).toBeNull()
    expect(isSharedDevice()).toBe(false)
  })
})
