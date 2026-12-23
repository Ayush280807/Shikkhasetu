import { useSyncExternalStore } from 'react'
import { browserStore } from '@/lib/browserStore'
import type { Language } from '@/lib/format'
import { mainLanguage, type Part, pickVoice, type Voice } from './speech'

/** Reads answers aloud with the voices of the browser. Only one text is read at a time. */

export const speeds = ['0.75', '1', '1.25', '1.5'] as const
export type VoiceSettings = {
  /** Shows the button that reads an answer. */
  isOn: boolean
  /** Reads every new answer of the tutor without being asked. */
  isAutomatic: boolean
  speed: number
  /** The chosen voice for a language, by its address in this browser. */
  voices: Partial<Record<Language, string>>
  /** This person knows that some voices send the text to the maker of the browser. */
  mayUseInternet: boolean
}

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const tell = () => listeners.forEach((listener) => listener())

const SETTINGS = 'voice-settings'
const usual: VoiceSettings = {
  isOn: true,
  isAutomatic: false,
  speed: 1,
  voices: {},
  mayUseInternet: false,
}
let saved: { text: string | null; settings: VoiceSettings } = { text: null, settings: usual }
/** The settings of this browser. They change with the person, because logging out clears them. */
function readSettings() {
  const text = browserStore.get(SETTINGS)
  if (text !== saved.text) {
    let found: Partial<VoiceSettings> = {}
    try {
      found = JSON.parse(text ?? '{}') as Partial<VoiceSettings>
    } catch {
      // Damaged settings count as none.
    }
    saved = { text, settings: { ...usual, ...found } }
  }
  return saved.settings
}
export const useVoiceSettings = () => useSyncExternalStore(subscribe, readSettings, () => usual)
export function changeVoiceSettings(change: Partial<VoiceSettings>) {
  const next = { ...readSettings(), ...change }
  browserStore.set(SETTINGS, JSON.stringify(next))
  // A new speed or voice counts from the sentence that is being read.
  if (reading && !reading.isPaused) speak()
  tell()
}

const synthesis = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis)
const none: SpeechSynthesisVoice[] = []
let voices = none
function subscribeToVoices(listener: () => void) {
  const update = () => {
    voices = synthesis()?.getVoices() ?? none
    listener()
  }
  // Many browsers load their voices only after they were asked for them once.
  if (!voices.length) update()
  synthesis()?.addEventListener?.('voiceschanged', update)
  return () => synthesis()?.removeEventListener?.('voiceschanged', update)
}
/** The voices of this device and browser. */
export const useVoices = (): readonly Voice[] =>
  useSyncExternalStore(
    subscribeToVoices,
    () => voices,
    () => none,
  )

type Reading = {
  /** The control that started it. */
  id: string
  parts: Part[]
  at: number
  isPaused: boolean
  /** The voice did not work, for example because the device has not installed it. */
  hasFailed: boolean
}
let reading: Reading | null = null
// Some browsers forget a sentence in the middle when nothing refers to it any more.
let sentence: SpeechSynthesisUtterance | null = null

export const useReading = () =>
  useSyncExternalStore(
    subscribe,
    () => reading,
    () => null,
  )

function change(next: Reading | null) {
  reading = next
  tell()
}

/** Says the current part, and then the ones after it. */
function speak() {
  const device = synthesis()
  sentence = null
  device?.cancel()
  if (!device || !reading) return
  const { parts, at } = reading
  const { speed, voices: wanted } = readSettings()
  const { text, language } = parts[at]!
  const next = () => {
    if (!reading) return
    if (at + 1 >= parts.length) return change(null)
    change({ ...reading, at: at + 1 })
    speak()
  }
  const main = mainLanguage(parts)
  const voice =
    pickVoice(voices, language, wanted[language]) ??
    // A Bengali or Hindi voice can read English words, but not the other way round.
    (language === 'en' ? pickVoice(voices, main, wanted[main]) : null)
  if (!voice) return next()
  const current = new SpeechSynthesisUtterance(text)
  current.voice = voice
  current.lang = voice.lang
  current.rate = speed
  // Stopping also ends the sentence, so only the newest one may go on.
  current.onend = () => sentence === current && next()
  current.onerror = () =>
    sentence === current && change({ ...reading!, isPaused: true, hasFailed: true })
  sentence = current
  device.speak(current)
}

export function startReading(id: string, parts: Part[]) {
  if (!parts.length) return
  change({ id, parts, at: 0, isPaused: false, hasFailed: false })
  speak()
}
export function stopReading() {
  if (!reading) return
  change(null)
  speak()
}
/** Pausing remembers the sentence. The pause of the browser itself does not work on phones. */
export function pauseReading() {
  if (!reading) return
  change({ ...reading, isPaused: true })
  sentence = null
  synthesis()?.cancel()
}
export function continueReading() {
  if (!reading) return
  change({ ...reading, isPaused: false, hasFailed: false })
  speak()
}
