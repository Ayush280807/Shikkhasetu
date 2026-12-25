import { useEffect } from 'react'
import { isLoginOver, isSharedDevice, noteLeaving, noteReturn, noteUse } from '@/lib/loginStore'
import { signOut } from './session'

/** Logs out by itself when nobody has used a shared computer for a while. */
export function useIdleLogout() {
  useEffect(() => {
    if (!isSharedDevice()) return
    noteReturn()
    const end = () => {
      clearInterval(timer)
      void signOut()
    }
    const active = () => {
      // The computer may have slept. Then the first touch must not bring the login back.
      if (!isLoginOver()) noteUse()
    }
    // The browser can keep a page that was left, and show it again without loading it.
    const back = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      if (isLoginOver()) end()
      else noteReturn()
    }
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    for (const name of events) window.addEventListener(name, active, { passive: true })
    window.addEventListener('pagehide', noteLeaving)
    window.addEventListener('pageshow', back)
    const timer = setInterval(() => isLoginOver() && end(), 15_000)
    return () => {
      clearInterval(timer)
      for (const name of events) window.removeEventListener(name, active)
      window.removeEventListener('pagehide', noteLeaving)
      window.removeEventListener('pageshow', back)
    }
  }, [])
}
