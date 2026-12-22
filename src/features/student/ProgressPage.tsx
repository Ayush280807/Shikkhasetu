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
import { Card, Meter, Page, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { formatDate, percent, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { practiceLink, reviseLink, type Subject, useMySubjects, useUnits } from './academics'

type Progress = {
  topic_id: string
  answered: number
  points: number
  max_points: number
  last_practised_at: string
}

export function ProgressPage() {
  const me = useMe()
  const subjects = useMySubjects()
  const progress = useQuery({
    queryKey: ['topic-progress'],
    queryFn: () =>
      load<Progress[]>(
        db()
          .from('topic_progress')
          .select('topic_id, answered, points, max_points, last_practised_at')
          .eq('user_id', me.id),
      ),
  })
  const scores = useQuery({
    queryKey: ['score-history'],
    queryFn: async () => {
      const rows = await load<{ submitted_at: string; score: number; max_score: number }[]>(
        db()
          .from('quiz_attempts')
          .select('submitted_at, score, max_score')
          .eq('user_id', me.id)
          .eq('status', 'graded')
          .order('submitted_at', { ascending: false })
          .limit(30),
      )
      return rows.reverse().map((row) => ({
        date: formatDate(row.submitted_at),
        score: percent(row.score, row.max_score),
      }))
    },
  })
  return (
    <Page title="Progress" intro="Worked out only from quizzes you have completed and had marked.">
      <Section title="Quiz scores">
        <Loaded query={scores}>
          {(data) =>
            data.length > 1 ? (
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
                    Your last {data.length} marked quizzes. The latest score was{' '}
                    {data.at(-1)!.score}%.
                  </figcaption>
                </figure>
              </Card>
            ) : (
              <Empty title="Not enough results yet">
                Complete two quizzes to see how your scores change.
              </Empty>
            )
          }
        </Loaded>
      </Section>
      <Loaded query={subjects}>
        {(list) => (
          <Loaded query={progress}>
            {(rows) => (
              <>
                {list.map((subject) => (
                  <SubjectTopics key={subject.id} subject={subject} progress={rows} />
                ))}
              </>
            )}
          </Loaded>
        )}
      </Loaded>
    </Page>
  )
}

function SubjectTopics({ subject, progress }: { subject: Subject; progress: Progress[] }) {
  const units = useUnits(subject.id)
  const link = 'font-semibold text-teal-deep underline underline-offset-4'
  return (
    <Section title={subject.name}>
      <Loaded query={units}>
        {(list) => {
          const practised = list
            .flatMap((unit) => unit.topics)
            .flatMap((topic) => {
              const row = progress.find((p) => p.topic_id === topic.id)
              return row ? [{ topic, row, value: percent(row.points, row.max_points)! }] : []
            })
            .sort((a, b) => a.value - b.value)
          if (!practised.length) {
            return (
              <Empty title="No topics practised yet">
                <Link to={practiceLink(subject.id)} className={link}>
                  Start practising
                </Link>
              </Empty>
            )
          }
          return (
            <Card>
              <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
                {practised.map(({ topic, row, value }) => (
                  <li key={topic.id}>
                    <Meter
                      label={topic.name}
                      value={value}
                      note={`${plural(row.answered, 'question')}, last on ${formatDate(row.last_practised_at)}`}
                    />
                    <p className="mt-1 text-sm">
                      <Link to={reviseLink(subject.id, topic.name)} className={link}>
                        Revise
                      </Link>{' '}
                      or{' '}
                      <Link to={practiceLink(subject.id, topic.id)} className={link}>
                        practise
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )
        }}
      </Loaded>
    </Section>
  )
}
