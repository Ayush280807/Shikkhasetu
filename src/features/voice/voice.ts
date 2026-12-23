import { useEffect, useRef, useState } from 'react'
import { useMe } from '@/features/auth/auth'
import { browserStore } from '@/lib/browserStore'
import { callBackend, loadChange, useAction, UserError } from '@/lib/data'
import { useLanguages } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { stopReading } from './player'
import { record, type Recording } from './recorder'

/** The languages people can speak, in their own words. */
const spoken = { auto: 'Any', en: 'English', bn: 'বাংলা', hi: 'हिन्दी' } as const
export type SpokenLanguage = keyof typeof spoken

const LANGUAGE = 'voice-language'
/**
 * The language chosen last on this device, or the one in which this person wants answers. Comes
 * with a function to change it and with the languages that ShikkhaSetu offers.
 */
export function useSpokenLanguage() {
  const me = useMe()
  const offered = useLanguages().map(([key]) => key as string)
  const options = (Object.entries(spoken) as [SpokenLanguage, string][]).filter(
    ([key]) => key === 'auto' || offered.includes(key),
  )
  const [chosen, setChosen] = useState(() => browserStore.get(LANGUAGE) ?? me.language ?? 'auto')
  const change = (next: SpokenLanguage) => {
    browserStore.set(LANGUAGE, next)
    setChosen(next)
  }
  const language = options.find(([key]) => key === chosen)?.[0] ?? 'auto'
  return [language, change, options] as const
}

/** Sends a recording to the backend and returns what was said. */
async function writeDown(sound: Blob, language: SpokenLanguage, signal: AbortSignal) {
  const details = new URLSearchParams({ id: crypto.randomUUID() })
  if (language !== 'auto') details.set('language', language)
  const response = await callBackend(`voice?${details}`, sound, signal)
  return ((await response.json()) as { text: string }).text
}

/** Agrees to the use of voice input, or takes that back. */
export function useVoiceAgreement(onDone?: () => void) {
  const me = useMe()
  return useAction((agrees: boolean) => {
    const at = agrees ? new Date().toISOString() : null
    const table = db().from('learning_preferences')
    return loadChange(
      table.update({ voice_consented_at: at }).eq('user_id', me.id).select('user_id'),
    )
  }, onDone)
}

/** Puts spoken words into a text: at the cursor, or in place of the marked words. */
export function insertWords(text: string, words: string, from: number, to: number) {
  // The cursor of a field that nobody used yet stands at the start, where no one wants the words.
  if (!from && !to) from = to = text.length
  const before = text.slice(0, from)
  const after = text.slice(to)
  const start = before + (/\S$/.test(before) ? ' ' : '') + words
  return { text: start + (/^[^\s.,;:?!)।]/.test(after) ? ' ' : '') + after, cursor: start.length }
}

/** The same for a field on the page, as if someone had typed it. */
export function typeInto(field: HTMLInputElement | HTMLTextAreaElement, words: string) {
  const { text, cursor } = insertWords(
    field.value,
    words,
    field.selectionStart ?? 0,
    field.selectionEnd ?? 0,
  )
  const limited = field.maxLength > 0 ? text.slice(0, field.maxLength) : text
  const { prototype } =
    field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement
  // React notices only a change that goes past its own copy of the value.
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, limited)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.focus()
  field.setSelectionRange(cursor, cursor)
}

type Step = 'closed' | 'agree' | 'starting' | 'recording' | 'writing' | 'problem'

/** One spoken text, from the first press to the finished words. Nothing is asked or sent here. */
export function useVoice(onText: (text: string) => void) {
  const me = useMe()
  const [step, setStep] = useState<Step>('closed')
  const [recording, setRecording] = useState<Recording | null>(null)
  const [problem, setProblem] = useState('')
  const [language, setLanguage, options] = useSpokenLanguage()
  // The page can draw itself again during a recording, which then needs the newest of both.
  const newest = useRef({ onText, language })
  useEffect(() => {
    newest.current = { onText, language }
  })
  const running = useRef<AbortController | null>(null)
  const cancel = () => running.current?.abort()
  useEffect(() => cancel, [])

  async function start() {
    cancel()
    // The microphone would hear the answer that is being read aloud.
    stopReading()
    const run = new AbortController()
    running.current = run
    setStep('starting')
    try {
      const current = await record(run.signal)
      setRecording(current)
      setStep('recording')
      const sound = await current.done
      setStep('writing')
      if (!sound) {
        throw new UserError(
          'The microphone picked up no sound. Check that it is not muted, and try again.',
        )
      }
      const text = await writeDown(sound, newest.current.language, run.signal)
      setStep('closed')
      newest.current.onText(text)
    } catch (error) {
      if (run.signal.aborted) return
      // The agreement was taken back on another device.
      if (error instanceof UserError && error.code === 'consent') return setStep('agree')
      setProblem(
        error instanceof UserError ? error.message : 'That did not work. Please type instead.',
      )
      setStep('problem')
    }
  }
  const agree = useVoiceAgreement(() => void start())
  return {
    step,
    recording,
    problem,
    language,
    setLanguage,
    languages: options,
    agree,
    start: () => void start(),
    open() {
      if (me.voice) void start()
      else setStep('agree')
    },
    close() {
      cancel()
      setStep('closed')
    },
  }
}
