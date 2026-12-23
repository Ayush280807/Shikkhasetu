import { Bot, Camera, ListChecks, PencilLine } from 'lucide-react'
import { Link } from 'react-router'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Card, List, Meter, Page, Section, Stat, Stats } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { formatCount, formatDate, formatDateTime, modes, plural } from '@/lib/format'
import { practiceLink, reviseLink, useDashboard, useEnrolment } from './academics'

const actions = [
  {
    to: '/app/tutor',
    label: 'Ask the tutor',
    note: 'Explain, practise, test or revise',
    icon: Bot,
  },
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
const link = 'font-semibold text-teal-deep underline underline-offset-4'

export function DashboardPage() {
  const me = useMe()
  const dashboard = useDashboard()
  const enrolment = useEnrolment()
  return (
    <Page
      title={`Welcome, ${me.name.split(' ')[0]}`}
      intro={
        enrolment.data && (
          <>
            {enrolment.data.institution_name}, semester {enrolment.data.semester}, admitted{' '}
            {enrolment.data.admission_year}.{' '}
            <Link to="/app/profile" className={link}>
              Edit profile
            </Link>
          </>
        )
      }
    >
      {enrolment.data === null && (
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
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {actions.map(({ to, label, note, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="block h-full rounded-xl border border-line bg-white p-4 hover:border-teal sm:p-5"
            >
              <Icon aria-hidden="true" className="size-6 text-teal-deep" />
              <span className="mt-3 block font-display text-lg font-bold text-navy">{label}</span>
              <span className="mt-0.5 block text-sm text-slate">{note}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Loaded query={dashboard}>
        {(data) => (
          <>
            {data.assignments.length > 0 && (
              <Section title="Assignments to do">
                <List>
                  {data.assignments.map((item) => (
                    <li key={item.id}>
                      <Link
                        to={`/app/assignments/${item.id}`}
                        className="block px-5 py-4 hover:bg-mist"
                      >
                        <span className="font-semibold text-navy">{item.title}</span>
                        <span className="block text-sm text-slate">
                          {item.class_name}
                          {item.due_at && `, due ${formatDateTime(item.due_at)}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </List>
              </Section>
            )}

            <div className="grid gap-8 lg:grid-cols-2">
              <Section title="Continue learning">
                {data.sessions.length ? (
                  <List>
                    {data.sessions.map((session) => (
                      <li key={session.id}>
                        <Link
                          to={`/app/tutor/${session.id}`}
                          className="block px-5 py-4 hover:bg-mist"
                        >
                          <span className="line-clamp-1 font-semibold text-navy">
                            {session.title}
                          </span>
                          <span className="block text-sm text-slate">
                            {modes[session.mode]}
                            {session.subject && `, ${session.subject}`}.{' '}
                            {formatDate(session.updated_at)}
                          </span>
                        </Link>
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
                        <p className="font-semibold text-navy">{topic.name}</p>
                        <p className="text-sm text-slate">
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
                  <Card key={subject.id}>
                    <Meter
                      label={subject.name}
                      value={subject.percent}
                      note={
                        subject.topics > 0
                          ? `${subject.practised} of ${plural(subject.topics, 'topic')} practised`
                          : plural(subject.quizzes, 'marked quiz', 'marked quizzes')
                      }
                    />
                    <Link
                      to={`/app/subjects/${subject.id}`}
                      className={`${link} mt-3 inline-block`}
                    >
                      Open subject
                    </Link>
                  </Card>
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
