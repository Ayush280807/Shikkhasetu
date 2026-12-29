import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setSharedDevice } from '@/lib/loginStore'
import { signOut } from './session'
import { useIdleLogout } from './useIdleLogout'

vi.mock('./session', () => ({ signOut: vi.fn(() => Promise.resolve()) }))
const minutes = (count: number) => vi.advanceTimersByTime(count * 60_000)

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

it('logs out after 20 minutes without activity on a shared computer', () => {
  setSharedDevice(true)
  renderHook(() => useIdleLogout())
  minutes(19)
  window.dispatchEvent(new Event('keydown'))
  minutes(19)
  expect(signOut).not.toHaveBeenCalled()
  minutes(2)
  expect(signOut).toHaveBeenCalledOnce()
})

it('does not count the first touch after a long sleep as activity', () => {
  setSharedDevice(true)
  renderHook(() => useIdleLogout())
  // A sleeping computer runs no timers, but its clock goes on.
  vi.setSystemTime(Date.now() + 60 * 60_000)
  window.dispatchEvent(new Event('pointerdown'))
  minutes(1)
  expect(signOut).toHaveBeenCalledOnce()
})

it('logs out when the browser shows a page again that was left for a while', () => {
  setSharedDevice(true)
  renderHook(() => useIdleLogout())
  window.dispatchEvent(new Event('pagehide'))
  vi.setSystemTime(Date.now() + 2 * 60_000)
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  expect(signOut).toHaveBeenCalledOnce()
})

it('logs the team out after 30 minutes without activity, on every computer', () => {
  localStorage.clear()
  renderHook(() => useIdleLogout(true))
  minutes(29)
  window.dispatchEvent(new Event('pointerdown'))
  minutes(29)
  expect(signOut).not.toHaveBeenCalled()
  minutes(2)
  expect(signOut).toHaveBeenCalledOnce()
  localStorage.clear()
})

it('never logs out on the own device', () => {
  renderHook(() => useIdleLogout())
  minutes(300)
  expect(signOut).not.toHaveBeenCalled()
})
