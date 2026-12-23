import { Mic } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useAiUsage } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ActionError } from '@/components/ui/feedback'
import { Segmented } from '@/components/ui/fields'
import { canRecord, LONGEST, type Recording } from './recorder'
import { type SpokenLanguage, typeInto, useVoice } from './voice'

/** Who turns speech into text, and what happens to a recording there. */
const services = {
  compatible: {
    name: 'Groq',
    keeps:
      'Groq does not keep it either, unless it looks into a fault or misuse. Then it can keep it for up to 30 days.',
  },
  openai: { name: 'OpenAI', keeps: 'OpenAI treats it under its own rules.' },
}
type Service = keyof typeof services

const titles = {
  agree: 'Speak instead of typing',
  starting: 'Turning the microphone on',
  recording: 'Recording',
  writing: 'Writing down your words',
  problem: 'That did not work',
}

/**
 * A microphone for the field with this id. The spoken words appear in the field, where they can
 * be corrected. It shows only where voice input really works.
 */
export function VoiceInput({ field, className = '' }: { field: string; className?: string }) {
  const service = useAiUsage().data?.voice
  if (!service || !canRecord()) return null
  return <Microphone field={field} service={service} className={className} />
}

function Microphone({
  field,
  service,
  className,
}: {
  field: string
  service: Service
  className: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [added, setAdded] = useState(false)
  const voice = useVoice((words) => {
    // The page behind an open window cannot take the focus.
    dialog.current?.close()
    const target = document.getElementById(field)
    if (target) typeInto(target as HTMLTextAreaElement, words)
    setAdded(true)
  })
  const { step } = voice
  const isOpen = step !== 'closed'
  useEffect(() => {
    if (isOpen) dialog.current?.showModal()
    else dialog.current?.close()
  }, [isOpen])
  return (
    <>
      <button
        type="button"
        aria-label="Speak instead of typing"
        title="Speak instead of typing"
        onClick={() => {
          setAdded(false)
          voice.open()
        }}
        className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-heading ${className}`}
      >
        <Mic aria-hidden="true" className="size-5" />
      </button>
      <span role="status" className="sr-only">
        {added && 'Your words are in the text field. Check them before you send them.'}
      </span>
      <dialog
        ref={dialog}
        aria-label="Voice input"
        onClose={voice.close}
        className="m-auto w-[min(29rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-6 text-left shadow-float"
      >
        <div role="status">
          {step !== 'closed' && (
            <h2 className="flex items-center gap-3 text-xl font-bold">
              {step === 'recording' && (
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 animate-pulse rounded-full bg-danger"
                />
              )}
              {titles[step]}
            </h2>
          )}
        </div>
        {step === 'agree' && (
          <Content
            action="Agree and record"
            busy={voice.agree.isPending}
            onAction={() => voice.agree.mutate(true)}
            cancel="Not now"
            onCancel={voice.close}
          >
            <p>
              Your words appear as text that you can correct. Nothing is sent to the tutor before
              you send it yourself. To replace a wrong word, mark it and speak again.
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-muted">
              <li>
                The microphone is on only while this window says “Recording”, for up to one minute.
              </li>
              <li>
                The recording goes to {services[service].name}, an AI company in the USA, which
                turns it into text. ShikkhaSetu does not keep it. {services[service].keeps}
              </li>
              <li>You can take this back in Settings at any time.</li>
            </ul>
            <ActionError error={voice.agree.error} />
          </Content>
        )}
        {step === 'starting' && (
          <Content cancel="Cancel" onCancel={voice.close}>
            <p className="text-muted">Your browser may ask you to allow it.</p>
          </Content>
        )}
        {step === 'recording' && voice.recording && (
          <Content
            action="Done"
            onAction={voice.recording.finish}
            cancel="Cancel"
            onCancel={voice.close}
          >
            <Live recording={voice.recording} />
            <Language
              value={voice.language}
              options={voice.languages}
              onChange={voice.setLanguage}
            />
          </Content>
        )}
        {step === 'writing' && (
          <Content cancel="Cancel" onCancel={voice.close}>
            <p className="animate-pulse text-muted">The microphone is off. This takes a moment.</p>
          </Content>
        )}
        {step === 'problem' && (
          <Content
            action="Try again"
            onAction={voice.start}
            cancel="Type instead"
            onCancel={voice.close}
          >
            <p>{voice.problem}</p>
          </Content>
        )}
      </dialog>
    </>
  )
}

/** What stands below the title, and what the person can do. */
function Content({
  children,
  action,
  onAction,
  busy,
  cancel,
  onCancel,
}: {
  children: ReactNode
  action?: string
  onAction?: () => void
  busy?: boolean
  cancel: string
  onCancel: () => void
}) {
  return (
    <>
      <div className="mt-3">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" size="small" onClick={onCancel}>
          {cancel}
        </Button>
        {action && (
          <Button key={action} autoFocus size="small" busy={busy} onClick={onAction}>
            {action}
          </Button>
        )}
      </div>
    </>
  )
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The time so far, and bars that move with the voice. */
function Live({ recording }: { recording: Recording }) {
  const [seconds, setSeconds] = useState(0)
  const bars = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    const draw = () => {
      bars.current?.style.setProperty('--loudness', recording.loudness().toFixed(3))
      setSeconds(Math.min(LONGEST, Math.floor((Date.now() - recording.startedAt) / 1000)))
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [recording])
  return (
    <div className="flex items-center justify-between gap-6 rounded-xl border border-line bg-well px-5 py-4">
      <p>
        <span role="timer" className="text-3xl font-semibold text-heading tabular-nums">
          {clock(seconds)}
        </span>
        <span className="text-muted"> of {clock(LONGEST)}</span>
      </p>
      <div ref={bars} aria-hidden="true" className="flex h-11 items-center gap-1.5">
        {[0.4, 0.7, 1, 0.8, 0.95, 0.6, 0.35].map((share, i) => (
          <span
            key={i}
            className="w-1.5 rounded-full bg-accent"
            style={{ height: `calc(12% + 88% * var(--loudness, 0) * ${share})` }}
          />
        ))}
      </div>
    </div>
  )
}

function Language({
  value,
  options,
  onChange,
}: {
  value: SpokenLanguage
  options: [SpokenLanguage, string][]
  onChange: (value: SpokenLanguage) => void
}) {
  return (
    <div className="mt-5">
      <Segmented legend="Language you speak" value={value} onChange={onChange} options={options} />
      <p className="mt-2 text-sm text-muted">
        Choosing the language gives better results. English words in between are fine.
      </p>
    </div>
  )
}
