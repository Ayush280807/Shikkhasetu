import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'
const listeners = new Set<() => void>()

/** The colours in use. public/theme.js sets them before the page is drawn. */
const read = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

export function setTheme(theme: Theme) {
  if (theme === 'light') document.documentElement.dataset.theme = theme
  else delete document.documentElement.dataset.theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'light' ? '#f2f7fa' : '#07121f')
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // The choice still counts until the page is closed.
  }
  listeners.forEach((listener) => listener())
}

export const useTheme = () =>
  useSyncExternalStore<Theme>(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => 'dark',
  )
