import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Empty, Loaded } from '@/components/ui/feedback'
import { Card, List, Meter, Page, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { formatDate, percent, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { practiceLink, reviseLink, useMySubjects } from './academics'

type Progress = {
  topic_id: string
  answered: number
  points: number
  max_points: number
  last_practised_at: string
}
type Attempt = { quiz_id: string; submitted_at: string; score: number; max_score: number }
type Result = {
  subject: { id: string; name: string }
  attempts: Attempt[]
  topics: (Progress & { name: string; value: number })[]
}

const unique = (ids: string[]) => [...new Set(ids)]
/** Loads the rows with these ids, and asks nothing when there are none. */
const byId = <T,>(table: string, columns: string, ids: string[]) =>
  ids.length ? load<T[]>(db().from(table).select(columns).in('id', unique(ids))) : []

function useResults(user: string) {
  return useQuery({
    queryKey: ['results'],
    queryFn: async () => {
      const [progress, attempts] = await Promise.all([
        load<Progress[]>(
          db()
            .from('topic_progress')
            .select('topic_id, answered, points, max_points, last_practised_at')
            .eq('user_id', user),
        ),
        load<Attempt[]>(
          db()
            .from('quiz_attempts')
            .select('quiz_id, submitted_at, score, max_score')
            .eq('user_id', user)
            .eq('status', 'graded')
            .order('submitted_at', { ascending: false })
            .limit(100),
        ),
      ])
      const [topics, quizzes] = await Promise.all([
        byId<{ id: string; name: string; unit_id: string }>(
          'topics',
          'id, name, unit_id',
          progress.map((row) => row.topic_id),
        ),
        byId<{ id: string; subject_id: string }>(
          'quizzes',
          'id, subject_id',
          attempts.map((row) => row.quiz_id),
        ),
      ])
      const units = await byId<{ id: string; subject_id: string }>(
        'units',
        'id, subject_id',
        topics.map((topic) => topic.unit_id),
      )
      const subjects = await byId<Result['subject']>(
        'subjects',
        'id, name',
        [...units, ...quizzes].map((row) => row.subject_id),
      )
      return {
        scores: attempts
          .slice(0, 30)
          .reverse()
          .map((row) => ({
            date: formatDate(row.submitted_at),
            score: percent(row.score, row.max_score),
          })),
        subjects: subjects
          .map((subject): Result => ({
            subject,
            attempts: attempts.filter(
              (row) => quizzes.find((quiz) => quiz.id === row.quiz_id)?.subject_id === subject.id,
            ),
            topics: progress
              .flatMap((row) => {
                const topic = topics.find((t) => t.id === row.topic_id)
                const unit = units.find((u) => u.id === topic?.unit_id)
                return topic && unit?.subject_id === subject.id
                  ? [{ ...row, name: topic.name, value: percent(row.points, row.max_points)! }]
                  : []
              })
              .sort((x, y) => x.value - y.value),
          }))
          .sort((x, y) => x.subject.name.localeCompare(y.subject.name)),
      }
    },
  })
}

const link = 'font-semibold text-teal-deep underline underline-offset-4'

export function ProgressPage() {
  const results = useResults(useMe().id)
  const mine = useMySubjects()
  return (
    <Page title="Progress" intro="Worked out only from quizzes you have completed and had marked.">
      <Loaded query={results}>
        {({ scores, subjects }) => {
          const untouched = (mine.data ?? []).filter(
            ({ id }) => !subjects.some((result) => result.subject.id === id),
          )
          return (
            <>
              <Section title="Quiz scores">
                <Scores data={scores} />
              </Section>
              {subjects.map((result) => (
                <SubjectResult key={result.subject.id} {...result} />
              ))}
              {untouched.length > 0 && (
                <Section title="Not practised yet">
                  <List>
                    {untouched.map((subject) => (
                      <li
                        key={subject.id}
                        className="flex flex-wrap items-center justify-between gap-x-4 px-5 py-3"
                      >
                        <span className="font-semibold text-navy">{subject.name}</span>
                        <Link
                          to={practiceLink(subject.id)}
                          aria-label={`Practise ${subject.name}`}
                          className={`${link} inline-flex min-h-11 items-center`}
                        >
                          Practise
                        </Link>
                      </li>
                    ))}
                  </List>
                </Section>
              )}
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

function Scores({ data }: { data: { date: string; score: number | null }[] }) {
  if (data.length < 2) {
    return (
      <Empty title="Not enough results yet">
        Complete two quizzes to see how your scores change.
      </Empty>
    )
  }
  return (
    <Card>
      <figure>
        <div className="h-64" aria-hidden="true">
          <ResponsiveContainer>
            <LineChart
              accessibilityLayer={false}
              data={data}
              margin={{ top: 8, right: 12, bottom: 0, left: -18 }}
            >
              <CartesianGrid stroke="var(--color-line)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: 'var(--color-slate)', fontSize: 13 }}
                tickLine={false}
                minTickGap={40}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={{ fill: 'var(--color-slate)', fontSize: 13 }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip formatter={(value) => [`${value}%`, 'Score']} />
              <Line
                dataKey="score"
                stroke="var(--color-teal)"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="mt-2 text-slate">
          Your last {data.length} marked quizzes. The latest score was {data.at(-1)!.score}%.
        </figcaption>
      </figure>
    </Card>
  )
}

function SubjectResult({ subject, attempts, topics }: Result) {
  const sum = (key: 'score' | 'max_score') =>
    attempts.reduce((total, row) => total + Number(row[key]), 0)
  return (
    <Section title={subject.name}>
      <Card className="grid gap-6">
        {attempts.length > 0 && (
          <Meter
            label="All quizzes together"
            value={percent(sum('score'), sum('max_score')) ?? 0}
            note={plural(attempts.length, 'marked quiz', 'marked quizzes')}
          />
        )}
        {topics.length > 0 && (
          <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {topics.map((topic) => (
              <li key={topic.topic_id}>
                <Meter
                  label={topic.name}
                  value={topic.value}
                  note={`${plural(topic.answered, 'question')}, last on ${formatDate(topic.last_practised_at)}`}
                />
                <p className="mt-1 text-sm">
                  <Link to={reviseLink(subject.id, topic.name)} className={link}>
                    Revise
                  </Link>{' '}
                  or{' '}
                  <Link to={practiceLink(subject.id, topic.topic_id)} className={link}>
                    practise
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Section>
  )
}
