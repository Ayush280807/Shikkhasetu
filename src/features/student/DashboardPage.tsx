import {
  BookOpen,
  Camera,
  ChevronRight,
  FileSearch,
  ListChecks,
  PencilLine,
  RotateCcw,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { BridgeScene } from '@/components/BridgeScene'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { List, Page, Ring, RowLink, Section, Stat, Stats } from '@/components/ui/Page'
import { Tile } from '@/components/ui/Tile'
import { useClosed, useMe } from '@/features/auth/auth'
import { useNews } from '@/features/news/news'
import { NewsForYou } from '@/features/news/NewsList'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { formatCount, formatDate, formatDateTime, modes, plural } from '@/lib/format'
import { partOf } from '@/lib/platform'
import { type Dashboard, practiceLink, reviseLink, useCurriculum, useDashboard } from './academics'

const actions = [
  {
    to: '/app/snap',
    label: 'Snap & Learn',
    note: 'Send a photo or PDF of a question',
    icon: Camera,
    tone: 'sun',
  },
  {
    to: '/app/practice',
    label: 'Practise',
    note: 'Questions at your level',
    icon: PencilLine,
    tone: 'violet',
  },
  {
    to: '/app/important-questions',
    label: 'Important questions',
    note: 'Exam suggestions for your papers',
    icon: ListChecks,
    tone: 'rose',
  },
  {
    to: '/app/papers',
    label: 'PYQ analysis',
    note: 'See what earlier papers asked',
    icon: FileSearch,
    tone: 'leaf',
  },
] as const
const link = 'text-link'

export function DashboardPage() {
  const me = useMe()
  const dashboard = useDashboard()
  const studies = useCurriculum()
  const closed = useClosed()
  const news = useNews({ view: 'mine', category: '', query: '', page: 0 }, 3)
  const open = actions.filter(({ to }) => !closed.includes(partOf(to)!))
  const canPractise = !closed.includes('practice')
  return (
    <Page
      title={me.name ? `Welcome, ${me.name.split(' ')[0]}` : 'Welcome'}
      intro={
        studies.data && (
          <>
            {studies.data.course} at {studies.data.college}, {studies.data.term_kind}{' '}
            {studies.data.semester}, admitted {studies.data.admission_year}.{' '}
            <Link to="/app/profile" className={link}>
              Edit profile
            </Link>
          </>
        )
      }
    >
      {studies.data === null && (
        <Notice>
          {me.roles.includes('teacher') ? (
            <>
              Your classes and questions are in{' '}
              <Link to="/teach" className={link}>
                Teach
              </Link>
              .
            </>
          ) : (
            <>
              Your study details are empty. Add them, or see your teacher application, in{' '}
              <Link to="/app/profile" className={link}>
                your profile
              </Link>
              .
            </>
          )}
        </Notice>
      )}
      <div className="grid gap-4">
        <AskBox />
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
          {open.map(({ to, label, note, icon, tone }) => (
            <li key={to}>
              <Link to={to} className="flex h-full flex-col gap-3 panel p-4 lift sm:p-5">
                <Tile icon={icon} tone={tone} />
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-snug font-bold text-heading">
                    {label}
                  </span>
                  <span className="mt-0.5 hidden text-sm text-muted sm:block">{note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <Loaded query={dashboard}>
        {(data) => (
          <>
            {data.assignments.length > 0 && (
              <Section title="Assignments to do">
                <List>
                  {data.assignments.map((item) => (
                    <li key={item.id}>
                      <RowLink to={`/app/assignments/${item.id}`}>
                        <span className="font-semibold text-heading">{item.title}</span>
                        <span className="block text-sm text-muted">
                          {item.class_name}
                          {item.due_at && `, due ${formatDateTime(item.due_at)}`}
                        </span>
                      </RowLink>
                    </li>
                  ))}
                </List>
              </Section>
            )}

            <NextStep data={data} canPractise={canPractise} />

            {(data.sessions.length > 0 || data.weak_topics.length > 1) && (
              <div className="grid gap-9 lg:auto-cols-fr lg:grid-flow-col lg:gap-8">
                {data.sessions.length > 0 && (
                  <Section
                    title="Continue learning"
                    action={
                      <Link to="/app/history" className={link}>
                        All conversations
                      </Link>
                    }
                  >
                    <List>
                      {data.sessions.map((session) => (
                        <li key={session.id}>
                          <RowLink to={`/app/tutor/${session.id}`}>
                            <span className="line-clamp-1 font-semibold text-heading">
                              {session.title}
                            </span>
                            <span className="block text-sm text-muted">
                              {modes[session.mode]}
                              {session.subject && `, ${session.subject}`}.{' '}
                              {formatDate(session.updated_at)}
                            </span>
                          </RowLink>
                        </li>
                      ))}
                    </List>
                  </Section>
                )}
                {data.weak_topics.length > 1 && (
                  <Section title="More topics to revise">
                    <List>
                      {data.weak_topics.slice(1).map((topic) => (
                        <li key={topic.id} className="flex items-center gap-4 px-5 py-3.5">
                          <Ring value={topic.percent} />
                          <div className="min-w-0">
                            <p className="font-semibold text-heading">{topic.name}</p>
                            <p className="text-sm text-muted">
                              <Link to={reviseLink(topic.subject_id, topic.name)} className={link}>
                                Revise
                              </Link>
                              {canPractise && (
                                <>
                                  {' '}
                                  or{' '}
                                  <Link
                                    to={practiceLink(topic.subject_id, topic.id)}
                                    className={link}
                                  >
                                    practise
                                  </Link>
                                </>
                              )}
                            </p>
                          </div>
                        </li>
                      ))}
                    </List>
                  </Section>
                )}
              </div>
            )}

            <NewsForYou news={news.data} />

            <Section
              title="Your subjects"
              action={
                <Link to="/app/subjects" className={link}>
                  All subjects
                </Link>
              }
            >
              {data.subjects.length ? (
                <ul className="grid gap-3 sm:gap-4 md:grid-cols-2">
                  {data.subjects.map((subject) => (
                    <li key={subject.id}>
                      <SubjectCard {...subject} />
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No subjects yet">
                  <Link to="/app/subjects" className={link}>
                    Add the subjects of this semester
                  </Link>
                </Empty>
              )}
            </Section>

            {data.totals.conversations + data.totals.quizzes > 0 && (
              <Section
                title="So far"
                action={
                  <Link to="/app/progress" className={link}>
                    Your progress
                  </Link>
                }
              >
                <Stats className="grid-cols-3">
                  <Stat label="Conversations" value={formatCount(data.totals.conversations)} />
                  <Stat label="Quizzes marked" value={formatCount(data.totals.quizzes)} />
                  <Stat label="Questions answered" value={formatCount(data.totals.questions)} />
                </Stats>
              </Section>
            )}
          </>
        )}
      </Loaded>
    </Page>
  )
}

function SubjectCard({ id, name, percent, topics, practised, quizzes }: Dashboard['subjects'][0]) {
  return (
    <Link
      to={`/app/subjects/${id}`}
      className="group flex h-full items-center gap-4 panel p-4 lift"
    >
      {percent === null ? (
        <Tile icon={BookOpen} tone="violet" size="large" />
      ) : (
        <Ring value={percent} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold text-heading">{name}</span>
        <span className="mt-0.5 block text-sm text-muted">
          {percent === null
            ? 'Not practised yet'
            : topics > 0
              ? `${practised} of ${plural(topics, 'topic')} practised`
              : plural(quizzes, 'marked quiz', 'marked quizzes')}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent"
      />
    </Link>
  )
}

/** One suggestion instead of many choices. It follows only from marked answers. */
function NextStep({ data, canPractise }: { data: Dashboard; canPractise: boolean }) {
  const [topic] = data.weak_topics
  const fresh = data.subjects.find((subject) => subject.percent === null)
  const weakest = data.subjects.toSorted((a, b) => (a.percent ?? 0) - (b.percent ?? 0)).at(0)
  if (topic)
    return (
      <Step
        icon={RotateCcw}
        title={`Revise ${topic.name}`}
        note={`You have ${topic.percent}% so far.`}
      >
        <ButtonLink to={reviseLink(topic.subject_id, topic.name)}>Revise</ButtonLink>
        {canPractise && (
          <ButtonLink to={practiceLink(topic.subject_id, topic.id)} variant="secondary">
            Practise
          </ButtonLink>
        )}
      </Step>
    )
  const subject = fresh ?? weakest
  if (!subject || !canPractise) return null
  return (
    <Step
      icon={PencilLine}
      title={`Practise ${subject.name}`}
      note={
        fresh
          ? 'You have not practised this subject yet. A few questions show where you stand.'
          : `This is your lowest result, with ${subject.percent}%.`
      }
    >
      <ButtonLink to={practiceLink(subject.id)}>Start</ButtonLink>
    </Step>
  )
}

function Step({
  icon,
  title,
  note,
  children,
}: {
  icon: typeof PencilLine
  title: string
  note: string
  children: React.ReactNode
}) {
  return (
    <Section title="Your next step">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 panel p-5 sm:p-6">
        <div className="flex min-w-0 flex-[1_1_20rem] items-center gap-4">
          <Tile icon={icon} tone="violet" size="large" />
          <div className="min-w-0">
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="mt-0.5 text-muted">{note}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">{children}</div>
      </div>
    </Section>
  )
}

/** The question a student has right now, one step away from an answer. */
function AskBox() {
  const navigate = useNavigate()
  return (
    <form
      className="relative isolate grid gap-4 overflow-hidden rounded-2xl night bg-[linear-gradient(100deg,#0a1c2f,#0f3350)] p-5 shadow-card sm:p-8"
      onSubmit={(event) => {
        event.preventDefault()
        const send = (new FormData(event.currentTarget).get('question') as string).trim()
        if (send) void navigate('/app/tutor', { state: { send } })
      }}
    >
      <BridgeScene className="absolute top-0 right-0 -z-10 hidden h-[155%] w-auto opacity-60 mask-[linear-gradient(90deg,transparent,black_60%)] sm:block" />
      <label
        htmlFor="ask"
        className="font-display text-2xl font-extrabold tracking-tight text-heading sm:text-3xl"
      >
        What are you stuck on?
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex h-13 min-w-0 items-center rounded-lg border border-edge bg-well pr-1 transition-colors focus-within:border-accent hover:border-muted has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-accent sm:flex-1">
          <input
            id="ask"
            name="question"
            required
            maxLength={6000}
            autoComplete="off"
            placeholder="Ask in English, বাংলা or हिन्दी"
            className="h-full min-w-0 flex-1 rounded-lg bg-transparent px-4 text-lg text-heading outline-none placeholder:text-muted"
          />
          <VoiceInput field="ask" />
        </div>
        <Button type="submit" className="min-h-13">
          Ask the tutor
        </Button>
      </div>
      <AiNotice feature="tutor" />
    </form>
  )
}
