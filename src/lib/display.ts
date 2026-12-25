import { useSyncExternalStore } from 'react'

/** Colours and text size. They belong to the device, so they stay after someone logs out. */
export type Colours = 'device' | 'light' | 'dark'
export type TextSize = 'normal' | 'large' | 'largest'
type Display = { colours: Colours; text: TextSize }

const names = { colours: 'theme', text: 'text-size' } as const
const listeners = new Set<() => void>()
const prefersDark = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function saved(name: string) {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}
function read(): Display {
  const colours = saved(names.colours)
  const text = saved(names.text)
  return {
    colours: colours === 'light' || colours === 'dark' ? colours : 'device',
    text: text === 'large' || text === 'largest' ? text : 'normal',
  }
}
const first: Display = { colours: 'device', text: 'normal' }
let now: Display | undefined

/** public/theme.js has done the same before the page was drawn. */
function show({ colours, text }: Display) {
  const root = document.documentElement
  const isLight = colours === 'device' ? !prefersDark()?.matches : colours === 'light'
  if (isLight) root.dataset.theme = 'light'
  else delete root.dataset.theme
  if (text === 'normal') delete root.dataset.text
  else root.dataset.text = text
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isLight ? '#f4f8fb' : '#07121f')
}

export function setDisplay(change: Partial<Display>) {
  now = { ...(now ?? read()), ...change }
  show(now)
  try {
    if (now.colours === 'device') localStorage.removeItem(names.colours)
    else localStorage.setItem(names.colours, now.colours)
    if (now.text === 'normal') localStorage.removeItem(names.text)
    else localStorage.setItem(names.text, now.text)
  } catch {
    // The choice still counts until the page is closed.
  }
  listeners.forEach((listener) => listener())
}

/** The device may turn dark in the evening while the page is open. */
const follow = () => show((now ??= read()))

function subscribe(listener: () => void) {
  if (!listeners.size) prefersDark()?.addEventListener('change', follow)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) prefersDark()?.removeEventListener('change', follow)
  }
}

export const useDisplay = () =>
  useSyncExternalStore<Display>(
    subscribe,
    () => (now ??= read()),
    () => first,
  )
