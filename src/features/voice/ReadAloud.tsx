import { Pause, Play, Square, Volume2 } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/feedback'
import { languages } from '@/lib/format'
import {
  changeVoiceSettings,
  continueReading,
  pauseReading,
  speeds,
  startReading,
  stopReading,
  useReading,
  useVoices,
  useVoiceSettings,
} from './player'
import { mainLanguage, pickVoice, toSpeech } from './speech'

const quiet = 'text-sm'

/**
 * Reads an answer aloud. With `isNew`, it starts by itself for people who chose that. It shows
 * only in browsers that have voices.
 */
export function ReadAloud({
  text,
  isNew = false,
  className = '',
}: {
  text: string
  isNew?: boolean
  className?: string
}) {
  const id = useId()
  const voices = useVoices()
  const settings = useVoiceSettings()
  const reading = useReading()
  const [problem, setProblem] = useState<'voice' | 'internet' | null>(null)
  const isMine = reading?.id === id

  function prepare(mayUseInternet: boolean) {
    const parts = toSpeech(text)
    const language = mainLanguage(parts)
    const voice = pickVoice(voices, language, settings.voices[language])
    const missing = !voice ? 'voice' : !voice.localService && !mayUseInternet ? 'internet' : null
    return { parts, missing } as const
  }
  function start(mayUseInternet: boolean) {
    const { parts, missing } = prepare(mayUseInternet)
    setProblem(missing)
    if (!missing) startReading(id, parts)
  }

  const startAlone = useEffectEvent(() => {
    const { parts, missing } = prepare(settings.mayUseInternet)
    if (!missing) startReading(id, parts)
  })
  const isWanted = isNew && settings.isOn && settings.isAutomatic && voices.length > 0
  useEffect(() => {
    if (isWanted) startAlone()
  }, [isWanted])
  const stopMine = useEffectEvent(() => isMine && stopReading())
  useEffect(() => () => void stopMine(), [])

  if (!voices.length || !settings.isOn || !text) return null
  if (problem) {
    const name = languages[mainLanguage(toSpeech(text))]
    return (
      <Notice tone="info" className={`w-full ${className}`}>
        {problem === 'voice' ? (
          <p>
            This browser has no {name} voice. You can add one in the language settings of your phone
            or computer.
          </p>
        ) : (
          <p>
            The {name} voice of this browser works over the internet. The text of the answer goes to
            the maker of your browser, which turns it into speech.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-3">
          {problem === 'internet' && (
            <Button
              size="small"
              onClick={() => {
                changeVoiceSettings({ mayUseInternet: true })
                start(true)
              }}
            >
              Use this voice
            </Button>
          )}
          <Button variant="secondary" size="small" onClick={() => setProblem(null)}>
            {problem === 'internet' ? 'Not now' : 'Close'}
          </Button>
        </div>
      </Notice>
    )
  }
  if (!isMine)
    return (
      <Button
        variant="quiet"
        size="small"
        className={`${quiet} ${className}`}
        onClick={() => start(settings.mayUseInternet)}
      >
        <Volume2 aria-hidden="true" className="size-4" />
        Listen
      </Button>
    )
  const { isPaused, hasFailed, at, parts } = reading
  return (
    <div role="group" aria-label="Reading aloud" className={`flex flex-wrap ${className}`}>
      <Button
        variant="quiet"
        size="small"
        className={quiet}
        onClick={isPaused ? continueReading : pauseReading}
      >
        {isPaused ? (
          <Play aria-hidden="true" className="size-4" />
        ) : (
          <Pause aria-hidden="true" className="size-4" />
        )}
        {isPaused ? 'Continue' : 'Pause'}
      </Button>
      <Button variant="quiet" size="small" className={quiet} onClick={stopReading}>
        <Square aria-hidden="true" className="size-4" />
        Stop
      </Button>
      <Button
        variant="quiet"
        size="small"
        className={`${quiet} tabular-nums`}
        aria-label={`Speed ${settings.speed}×`}
        onClick={() => {
          const now = speeds.findIndex((speed) => Number(speed) === settings.speed)
          changeVoiceSettings({ speed: Number(speeds[(now + 1) % speeds.length]) })
        }}
      >
        {settings.speed}×
      </Button>
      <span className="self-center px-2 text-sm text-muted tabular-nums">
        <span className="sr-only">Sentence </span>
        {at + 1} of {parts.length}
      </span>
      {hasFailed && (
        <p role="alert" className="w-full px-3.5 text-sm">
          This voice does not work on your device.{' '}
          <Link to="/app/settings#voice" className="text-link">
            Choose another one
          </Link>
        </p>
      )}
    </div>
  )
}
