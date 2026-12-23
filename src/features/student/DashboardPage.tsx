import { Camera, ListChecks, PencilLine } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { List, Meter, Page, RowLink, Section, Stat, Stats } from '@/components/ui/Page'
import { useClosed, useMe } from '@/features/auth/auth'
import { useNews } from '@/features/news/news'
import { NewsForYou } from '@/features/news/NewsList'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { formatCount, formatDate, formatDateTime, modes, plural } from '@/lib/format'
import { partOf } from '@/lib/platform'
import { practiceLink, reviseLink, useCurriculum, useDashboard } from './academics'

const actions = [
  {
    to: '/app/snap',
    label: 'Snap & Learn',
    note: 'Send a photo or PDF of a question',
    icon: Camera,
  },
  { to: '/app/practice', label: 'Practise', note: 'Questions at your level', icon: PencilLine },
  {
    to: '/app/important-questions',
    label: 'Important questions',
    note: 'Exam suggestions for your papers',
    icon: ListChecks,
  },
]
const link = 'text-link'

export function DashboardPage() {
  const me = useMe()
  const dashboard = useDashboard()
  const studies = useCurriculum()
  const closed = useClosed()
  const news = useNews({ view: 'mine', category: '', query: '', page: 0 }, 3)
  const open = actions.filter(({ to }) => !closed.includes(partOf(to)!))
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
        <ul
          className={`grid gap-3 sm:gap-4 ${open.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
        >
          {open.map(({ to, label, note, icon: Icon }) => (
            <li key={to}>
              <Link to={to} className="flex h-full items-center gap-4 panel p-4 lift sm:p-5">
                <Icon aria-hidden="true" className="size-6 shrink-0 text-accent" />
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-snug font-bold text-heading">
                    {label}
                  </span>
                  <span className="block text-sm text-muted">{note}</span>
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

            <NewsForYou news={news.data} />

            <div className="grid gap-8 lg:grid-cols-2">
              <Section title="Continue learning">
                {data.sessions.length ? (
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
                ) : (
                  <Empty title="No conversations yet">
                    <Link to="/app/tutor" className={link}>
                      Ask your first question
                    </Link>
                  </Empty>
                )}
              </Section>

              <Section title="Topics to revise">
                {data.weak_topics.length ? (
                  <List>
                    {data.weak_topics.map((topic) => (
                      <li key={topic.id} className="px-5 py-4">
                        <p className="font-semibold text-heading">{topic.name}</p>
                        <p className="text-sm text-muted">
                          {topic.percent}% so far.{' '}
                          <Link to={reviseLink(topic.subject_id, topic.name)} className={link}>
                            Revise
                          </Link>{' '}
                          or{' '}
                          <Link to={practiceLink(topic.subject_id, topic.id)} className={link}>
                            practise
                          </Link>
                        </p>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="Nothing stands out yet">
                    A topic appears here once you have answered at least 3 questions on it and
                    scored under 60%.
                  </Empty>
                )}
              </Section>
            </div>

            <Section title="Your subjects">
              <div className="grid gap-4 md:grid-cols-2">
                {data.subjects.map((subject) => (
                  <Link
                    key={subject.id}
                    to={`/app/subjects/${subject.id}`}
                    className="block panel p-5 lift sm:p-6"
                  >
                    <Meter
                      label={subject.name}
                      value={subject.percent}
                      note={
                        subject.topics > 0
                          ? `${subject.practised} of ${plural(subject.topics, 'topic')} practised`
                          : plural(subject.quizzes, 'marked quiz', 'marked quizzes')
                      }
                    />
                  </Link>
                ))}
              </div>
            </Section>

            <Stats>
              <Stat label="Conversations" value={formatCount(data.totals.conversations)} />
              <Stat label="Quizzes marked" value={formatCount(data.totals.quizzes)} />
              <Stat label="Questions answered" value={formatCount(data.totals.questions)} />
            </Stats>
          </>
        )}
      </Loaded>
    </Page>
  )
}

/** The question a student has right now, one step away from an answer. */
function AskBox() {
  const navigate = useNavigate()
  return (
    <form
      className="grid gap-4 rounded-2xl border border-line bg-[radial-gradient(36rem_14rem_at_10%_0%,rgb(242_184_75/0.13),transparent)] bg-surface p-5 shadow-card sm:p-7"
      onSubmit={(event) => {
        event.preventDefault()
        const send = (new FormData(event.currentTarget).get('question') as string).trim()
        if (send) void navigate('/app/tutor', { state: { send } })
      }}
    >
      <label htmlFor="ask" className="font-display text-2xl font-bold tracking-tight text-heading">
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
