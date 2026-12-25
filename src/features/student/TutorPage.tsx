import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, Camera, LibraryBig, Plus, RotateCw, Send, Square } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { CopyButton } from '@/components/ui/CopyButton'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Head } from '@/components/Head'
import { Segmented, Select } from '@/components/ui/fields'
import { RichText } from '@/components/ui/RichText'
import { Tile } from '@/components/ui/Tile'
import { ReadAloud } from '@/features/voice/ReadAloud'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { load } from '@/lib/data'
import { formatDateTime, type Language, type Mode, modes } from '@/lib/format'
import { db } from '@/lib/supabase'
import { useMySubjects } from './academics'
import { ReportButton } from './ReportButton'
import { Sources } from './Sources'
import { askTutor, type Citation } from './tutorStream'

type Message = {
  id: number
  role: 'user' | 'assistant'
  content: string
  language: Language
  citations: Citation[]
  is_incomplete: boolean
  origin: 'ai' | 'template' | 'library' | 'none' | null
}
/** When the page asks the AI again, after how many attempts. */
type Later = { id: number; seconds: number; at: number; tries: number }
type Session = { id: string; title: string; mode: Mode; subject_id: string | null }
const PAGE = 30
/** How often the page asks the AI again by itself, and the longest time it waits in between. */
const RETRIES = 6
const LONGEST_WAIT = 300

const what: Record<Mode, string> = {
  explain: 'Breaks a concept into small steps.',
  practice: 'Sets a problem and offers a hint before any solution.',
  test: 'Asks you questions and shows which idea went wrong.',
  revise: 'Brings back the points you need before an exam.',
}

const goOn: Record<Language, string> = {
  en: 'Please continue your answer',
  bn: 'উত্তরের বাকি অংশটা লেখো',
  hi: 'उत्तर का बाकी हिस्सा लिखिए',
}

const starters: Record<Mode, string[]> = {
  explain: [
    'Explain binary search with a small example',
    'স্ট্যাক কীভাবে কাজ করে?',
    'Recursion ko simple bhasha mein samjhao',
  ],
  practice: ['Give me one problem on linked lists', 'Help me practise recurrence relations'],
  test: ['Ask me exam questions on sorting', 'Test me on propositional logic'],
  revise: ['Summarise trees before my exam', 'গ্রাফের গুরুত্বপূর্ণ বিষয়গুলো মনে করিয়ে দাও'],
}

/** Loads the conversation in the address, or starts a new one. */
export function TutorPage() {
  const { id } = useParams()
  const { key } = useLocation()
  const session = useQuery({
    queryKey: ['session', id],
    enabled: Boolean(id),
    queryFn: () =>
      load<Session | null>(
        db()
          .from('learning_sessions')
          .select('id, title, mode, subject_id')
          .eq('id', id!)
          .maybeSingle(),
      ),
  })
  if (!id) return <Conversation key={key} session={null} />
  return (
    <Loaded query={session}>
      {(found) =>
        found ? (
          <Conversation key={found.id} session={found} />
        ) : (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Notice tone="warning">This conversation no longer exists.</Notice>
            <ButtonLink to="/app/tutor" className="mt-5">
              Start a new one
            </ButtonLink>
          </div>
        )
      }
    </Loaded>
  )
}

function Conversation({ session }: { session: Session | null }) {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const queries = useQueryClient()
  // A question that was typed on the new-conversation screen, or prepared by Snap & Learn.
  const passed = location.state as { send?: string } | null

  const [subject, setSubject] = useState(session?.subject_id ?? params.get('subject') ?? '')
  const subjects = useMySubjects(subject)
  const wanted = params.get('mode') ?? ''
  const [mode, setMode] = useState<Mode>(
    session?.mode ?? (Object.hasOwn(modes, wanted) ? (wanted as Mode) : 'explain'),
  )
  const [draft, setDraft] = useState(params.get('ask') ?? '')
  const [asked, setAsked] = useState<string | null>(null)
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<Error | null>(null)
  const [searchFailed, setSearchFailed] = useState(false)
  const [waiting, setWaiting] = useState(0)
  // No model was free. The page asks again by itself, and the answer replaces the reply.
  const [later, setLater] = useState<Later | null>(null)
  const [replacing, setReplacing] = useState(false)
  // The answer that has just come, which can be read aloud by itself.
  const [newest, setNewest] = useState<number | null>(null)
  const busy = Boolean(asked) || replacing
  const [limit, setLimit] = useState(PAGE)
  const stop = useRef<AbortController | null>(null)
  // Sending the same question again after a problem must use the same id.
  const requestId = useRef<string | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const autoSent = useRef(false)

  const messages = useQuery({
    queryKey: ['messages', session?.id, limit],
    enabled: Boolean(session),
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const rows = await load<Message[]>(
        db()
          .from('messages')
          .select('id, role, content, language, citations, is_incomplete, origin')
          .eq('session_id', session!.id)
          .order('id', { ascending: false })
          .limit(limit),
      )
      return rows.reverse()
    },
  })
  const list = messages.data ?? []
  const lastId = list.at(-1)?.id

  useEffect(() => {
    if (lastId || asked) end.current?.scrollIntoView({ block: 'end' })
  }, [lastId, asked])
  useEffect(() => {
    // Follows the answer while it is written, unless the reader has scrolled up.
    const below = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
    if (partial && below < 240) end.current?.scrollIntoView({ block: 'end' })
  }, [partial])
  useEffect(() => () => stop.current?.abort(), [])

  /** Sends a question, or asks the AI to answer after all what the question bank replied to. */
  async function ask(
    session: Session,
    what: { message: string } | { replaces: number },
    tries = 0,
  ) {
    requestId.current ??= crypto.randomUUID()
    stop.current = new AbortController()
    setError(null)
    setLater(null)
    setPartial('')
    if ('message' in what) {
      setAsked(what.message)
      setDraft('')
    } else setReplacing(true)
    try {
      const answer = await askTutor(
        { session_id: session.id, request_id: requestId.current, ...what },
        (piece) => setPartial((current) => current + piece),
        stop.current.signal,
        setWaiting,
      )
      setSearchFailed(Boolean(answer.search_failed))
      setNewest(answer.message_id)
      requestId.current = null
      if (answer.wait && tries < RETRIES) {
        const seconds = Math.max(answer.wait, 5)
        const at = Date.now() + seconds * 1000
        setLater({ id: answer.message_id, seconds, at, tries: tries + 1 })
      }
    } catch (problem) {
      if (stop.current.signal.aborted) {
        requestId.current = null
        // Gives the server a moment to save the part that was already written.
        await new Promise((resolve) => setTimeout(resolve, 900))
      } else {
        setError(problem as Error)
        if ('message' in what) setDraft(what.message)
        if ((problem as { code?: string }).code === 'duplicate') requestId.current = null
      }
    }
    await Promise.all(
      [
        ['messages', session.id],
        ['session', session.id],
        ['dashboard'],
        ['history'],
        ['ai-usage'],
      ].map((queryKey) => queries.invalidateQueries({ queryKey })),
    )
    setAsked(null)
    setReplacing(false)
    setPartial('')
    setWaiting(0)
  }
  const askAgain = useEffectEvent((id: number, tries: number) => {
    if (session && !busy) void ask(session, { replaces: id }, tries)
  })
  useEffect(() => {
    if (!later || later.seconds > LONGEST_WAIT) return
    const timer = setTimeout(() => askAgain(later.id, later.tries), later.seconds * 1000)
    return () => clearTimeout(timer)
  }, [later])

  async function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setError(null)
    if (!session) {
      setAsked(question)
      try {
        const created = await load<{ id: string }>(
          db()
            .from('learning_sessions')
            .insert({ subject_id: subject || null, mode })
            .select('id')
            .single(),
        )
        navigate(`/app/tutor/${created.id}`, { replace: true, state: { send: question } })
      } catch (problem) {
        setError(problem as Error)
        setDraft(question)
        setAsked(null)
      }
      return
    }
    await ask(session, { message: question })
  }

  // Sends a question that was already confirmed on the previous screen. A new conversation
  // first gets its own address, which brings the question back here a second time.
  useEffect(() => {
    if (!passed?.send || autoSent.current) return
    autoSent.current = true
    const question = passed.send
    if (session) navigate(location.pathname, { replace: true, state: null })
    void send(question)
  })

  async function changeSetting(change: Partial<Pick<Session, 'mode' | 'subject_id'>>) {
    if (!session) return
    try {
      await load(db().from('learning_sessions').update(change).eq('id', session.id))
      await queries.invalidateQueries({ queryKey: ['session', session.id] })
    } catch (problem) {
      setError(problem as Error)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-3xl flex-col px-4 sm:px-8 lg:min-h-dvh">
      <Head title={session?.title ?? 'AI tutor'} />
      <div className="flex items-start justify-between gap-4 pt-6 pb-5 sm:pt-9">
        {session ? (
          <h1 className="min-w-0 text-2xl font-bold break-words">{session.title}</h1>
        ) : (
          <div className="flex items-center gap-4">
            <Tile icon={Bot} size="large" />
            <h1 className="text-3xl font-extrabold sm:text-[2.25rem]">AI tutor</h1>
          </div>
        )}
        {session && (
          <ButtonLink to="/app/tutor" variant="secondary" size="small" className="shrink-0">
            <Plus aria-hidden="true" className="size-5" />
            New
          </ButtonLink>
        )}
      </div>
      <div className="flex flex-wrap gap-4 border-b border-line pb-6">
        <Segmented
          legend="Mode"
          className="w-full sm:w-auto"
          value={mode}
          disabled={busy}
          onChange={(next) => {
            setMode(next)
            void changeSetting({ mode: next })
          }}
          options={Object.entries(modes) as [Mode, string][]}
        />
        <Select
          label="Subject"
          className="min-w-44 flex-1"
          value={subject}
          disabled={busy}
          onChange={(event) => {
            setSubject(event.target.value)
            void changeSetting({ subject_id: event.target.value || null })
          }}
          options={[
            ['', 'General question'],
            ...(subjects.data ?? []).map((s) => [s.id, s.name] as const),
          ]}
        />
      </div>

      <div className="flex-1 py-6">
        {!session && !asked && (
          <div key={mode} className="animate-settle">
            <h2 className="text-2xl font-bold">What are you stuck on?</h2>
            <p className="mt-2 max-w-xl text-muted">
              {what[mode]} Ask in English, Bengali, Hindi or a mix.
            </p>
            <ul className="mt-6 grid justify-items-start gap-3">
              {starters[mode].map((text) => (
                <li key={text}>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(text)
                      document.getElementById('question')?.focus()
                    }}
                    className="min-h-12 cursor-pointer rounded-2xl rounded-bl-sm border border-transparent bg-accent-soft px-4.5 py-2.5 text-left text-heading lift"
                  >
                    {text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {session && <Loaded query={messages}>{() => null}</Loaded>}
        {list.length >= limit && (
          <Button variant="quiet" size="small" onClick={() => setLimit(limit + PAGE)}>
            Show earlier messages
          </Button>
        )}
        {/* Answers have headings of their own, which belong below this one. */}
        {list.length > 0 && <h2 className="sr-only">Conversation</h2>}
        <ol className="grid gap-8" aria-label="Conversation">
          {list.map((message, i) => (
            <li key={message.id}>
              {message.role === 'user' ? (
                <Question>{message.content}</Question>
              ) : (
                <>
                  {message.origin === 'library' && (
                    <p className="mb-3">
                      <Badge tone="outline">
                        <LibraryBig aria-hidden="true" className="mr-1.5 size-4" />
                        From the question bank
                      </Badge>
                    </p>
                  )}
                  <RichText lang={message.language}>{message.content}</RichText>
                  {!busy && i === list.length - 1 && message.is_incomplete && (
                    <Button
                      variant="secondary"
                      size="small"
                      className="mt-4"
                      onClick={() => void send(goOn[message.language])}
                    >
                      Continue the answer
                    </Button>
                  )}
                  {session &&
                    !asked &&
                    i === list.length - 1 &&
                    (message.origin === 'library' || message.origin === 'none') &&
                    (replacing ? (
                      <div className="mt-5">
                        <Writing text={partial} waiting={waiting} />
                      </div>
                    ) : (
                      <FullAnswer
                        later={later}
                        onAsk={() => void ask(session, { replaces: message.id })}
                      />
                    ))}
                  <Sources citations={message.citations} general={message.origin === 'ai'} />
                  <div className="mt-1 flex flex-wrap items-start gap-x-2">
                    <CopyButton text={message.content} className="mt-1 -ml-3.5" />
                    <ReadAloud
                      text={message.content}
                      isNew={message.id === newest}
                      className="mt-1"
                    />
                    <ReportButton messageId={message.id} className="" />
                  </div>
                </>
              )}
            </li>
          ))}
          {asked && (
            <>
              <li>
                <Question>{asked}</Question>
              </li>
              <li>
                <Writing text={partial} waiting={waiting} />
              </li>
            </>
          )}
        </ol>
        {/* Screen readers hear that an answer is ready, not every small piece of it. */}
        <p role="status" className="sr-only">
          {busy
            ? 'The tutor is answering.'
            : list.at(-1)?.role === 'assistant'
              ? 'The answer is ready.'
              : ''}
        </p>
        <div ref={end} className="h-2 scroll-mb-56" />
      </div>

      <form
        data-covers-bottom=""
        className="sticky bottom-0 grid gap-2 bg-canvas pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault()
          void send(draft)
        }}
      >
        {error ? <ActionError error={error} /> : <AiNotice feature="tutor" />}
        {searchFailed && (
          <Notice tone="warning">
            Course documents could not be searched, so the last answer has no sources.
          </Notice>
        )}
        <div className="flex items-end gap-2 rounded-xl border border-edge bg-surface p-2 shadow-float transition-colors focus-within:border-accent has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-accent">
          <label htmlFor="question" className="sr-only">
            Your question
          </label>
          <textarea
            id="question"
            rows={2}
            maxLength={6000}
            value={draft}
            placeholder="Type your question"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, but not while a Bengali or Hindi keyboard is still composing a word.
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              void send(draft)
            }}
            className="field-sizing-content max-h-48 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-heading outline-none placeholder:text-muted"
          />
          <VoiceInput field="question" />
          {busy && session ? (
            <Button variant="secondary" size="small" onClick={() => stop.current?.abort()}>
              <Square aria-hidden="true" className="size-4" />
              Stop
            </Button>
          ) : (
            <Button type="submit" size="small" disabled={!draft.trim() || busy}>
              <Send aria-hidden="true" className="size-4" />
              Send
            </Button>
          )}
        </div>
        <p className="flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted">
          An AI writes the answers, and it can be wrong.
          <Link to="/app/snap" className="inline-flex min-h-8 items-center gap-2 text-link">
            <Camera aria-hidden="true" className="size-4.5" />
            Send a photo instead
          </Link>
        </p>
      </form>
    </div>
  )
}

/** The answer while it is being written. */
function Writing({ text, waiting }: { text: string; waiting: number }) {
  if (text) return <RichText>{text}</RichText>
  return (
    <p className="flex items-center gap-3 text-muted">
      <Pulse />
      {waiting ? `You ask quickly. Your answer starts in about ${waiting} seconds.` : 'Thinking…'}
    </p>
  )
}
const Pulse = () => (
  <span
    aria-hidden="true"
    className="size-3 shrink-0 animate-pulse rounded-full bg-sun shadow-[0_0_18px_4px_rgb(242_184_75/0.45)]"
  />
)

/** Says when the AI answers what only the question bank could reply to. */
function FullAnswer({ later, onAsk }: { later: Later | null; onAsk: () => void }) {
  if (later && later.seconds <= LONGEST_WAIT)
    return (
      <p role="status" className="mt-5 flex items-center gap-3 text-muted">
        <Pulse />
        The full answer follows here by itself, in about {later.seconds} seconds.
      </p>
    )
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button variant="secondary" size="small" onClick={onAsk}>
        <RotateCw aria-hidden="true" className="size-4" />
        Ask the AI again
      </Button>
      {later && (
        <span className="text-sm text-muted">
          Possible from about {formatDateTime(new Date(later.at).toISOString())}
        </span>
      )}
    </div>
  )
}

function Question({ children }: { children: string }) {
  return (
    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm border border-line bg-raised px-4.5 py-3 break-words whitespace-pre-wrap text-heading">
      {children}
    </p>
  )
}
