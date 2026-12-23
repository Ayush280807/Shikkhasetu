import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, Plus, Send, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { CopyButton } from '@/components/ui/CopyButton'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Head } from '@/components/Head'
import { Segmented, Select } from '@/components/ui/fields'
import { RichText } from '@/components/ui/RichText'
import { load } from '@/lib/data'
import { type Language, type Mode, modes } from '@/lib/format'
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
}
type Session = { id: string; title: string; mode: Mode; subject_id: string | null }
const PAGE = 30

const what: Record<Mode, string> = {
  explain: 'Breaks a concept into small steps.',
  practice: 'Sets a problem and offers a hint before any solution.',
  test: 'Asks you questions and shows which idea went wrong.',
  revise: 'Brings back the points you need before an exam.',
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
          .select('id, role, content, language, citations, is_incomplete')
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

  async function send(text: string) {
    const question = text.trim()
    if (!question || asked) return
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
    requestId.current ??= crypto.randomUUID()
    stop.current = new AbortController()
    setAsked(question)
    setPartial('')
    setDraft('')
    try {
      const answer = await askTutor(
        { session_id: session.id, message: question, request_id: requestId.current },
        (piece) => setPartial((current) => current + piece),
        stop.current.signal,
      )
      setSearchFailed(Boolean(answer.search_failed))
      requestId.current = null
    } catch (problem) {
      if (stop.current.signal.aborted) {
        requestId.current = null
        // Gives the server a moment to save the part that was already written.
        await new Promise((resolve) => setTimeout(resolve, 900))
      } else {
        setError(problem as Error)
        setDraft(question)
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
    setPartial('')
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
        <h1
          className={
            session
              ? 'min-w-0 text-2xl font-bold break-words'
              : 'text-3xl font-extrabold sm:text-[2.5rem]'
          }
        >
          {session ? session.title : 'AI tutor'}
        </h1>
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
          disabled={Boolean(asked)}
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
          disabled={Boolean(asked)}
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
        <ol className="grid gap-8" aria-label="Conversation">
          {list.map((message) => (
            <li key={message.id}>
              {message.role === 'user' ? (
                <Question>{message.content}</Question>
              ) : (
                <>
                  <RichText lang={message.language}>{message.content}</RichText>
                  {message.is_incomplete && (
                    <Notice tone="warning" className="mt-3">
                      This answer is incomplete. Ask “continue” to get the rest.
                    </Notice>
                  )}
                  <Sources citations={message.citations} />
                  <div className="mt-1 flex flex-wrap items-start gap-x-2">
                    <CopyButton text={message.content} className="mt-1 -ml-3.5" />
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
                {partial ? (
                  <RichText>{partial}</RichText>
                ) : (
                  <p className="flex items-center gap-3 text-muted">
                    <span
                      aria-hidden="true"
                      className="size-3 animate-pulse rounded-full bg-sun shadow-[0_0_18px_4px_rgb(242_184_75/0.45)]"
                    />
                    Thinking…
                  </p>
                )}
              </li>
            </>
          )}
        </ol>
        {/* Screen readers hear that an answer is ready, not every small piece of it. */}
        <p role="status" className="sr-only">
          {asked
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
          {asked && session ? (
            <Button variant="secondary" size="small" onClick={() => stop.current?.abort()}>
              <Square aria-hidden="true" className="size-4" />
              Stop
            </Button>
          ) : (
            <Button type="submit" size="small" disabled={!draft.trim() || Boolean(asked)}>
              <Send aria-hidden="true" className="size-4" />
              Send
            </Button>
          )}
        </div>
        <p className="flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted">
          Answers are AI-generated and can be wrong.
          <Link to="/app/snap" className="inline-flex min-h-8 items-center gap-2 text-link">
            <Camera aria-hidden="true" className="size-4.5" />
            Send a photo instead
          </Link>
        </p>
      </form>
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
