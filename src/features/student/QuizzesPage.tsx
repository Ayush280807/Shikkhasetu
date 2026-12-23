import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { List, Page, Pager } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { load, loadPage, useAction } from '@/lib/data'
import { formatDateTime, percent } from '@/lib/format'
import { db } from '@/lib/supabase'
import { useOpenQuiz } from './PracticePage'

type Row = {
  id: string
  quiz_id: string
  assignment_id: string | null
  status: 'in_progress' | 'grading' | 'graded'
  started_at: string
  score: number | null
  max_score: number | null
}
type Quiz = { id: string; title: string; kind: string; owner_id: string }
const SIZE = 15

export function QuizzesPage() {
  const me = useMe()
  const [page, setPage] = useState(0)
  const attempts = useQuery({
    queryKey: ['attempts', page],
    queryFn: async () => {
      const found = await loadPage<Row>(
        db()
          .from('quiz_attempts')
          .select('id, quiz_id, assignment_id, status, started_at, score, max_score', {
            count: 'exact',
          })
          .eq('user_id', me.id)
          .order('started_at', { ascending: false })
          .range(page * SIZE, page * SIZE + SIZE - 1),
      )
      const ids = [...new Set(found.rows.map((row) => row.quiz_id))]
      const quizzes = ids.length
        ? await load<Quiz[]>(db().from('quizzes').select('id, title, kind, owner_id').in('id', ids))
        : []
      return {
        ...found,
        rows: found.rows.map((row) => ({
          ...row,
          quiz: quizzes.find((q) => q.id === row.quiz_id),
        })),
      }
    },
  })
  const open = useOpenQuiz()
  const retake = useAction((quiz: string) => open(quiz))
  const remove = useAction((quiz: string) => load(db().from('quizzes').delete().eq('id', quiz)))

  return (
    <Page
      title="Quizzes and results"
      intro="Every practice set and test you have started."
      actions={<ButtonLink to="/app/practice">New practice or test</ButtonLink>}
    >
      <ActionError error={remove.error ?? retake.error} />
      <Loaded query={attempts}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <List>
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4"
                  >
                    <div className="min-w-56 flex-1">
                      <Link
                        to={`/app/attempt/${row.id}`}
                        className="font-semibold text-heading underline-offset-4 hover:underline"
                      >
                        {row.quiz?.title ?? 'Class quiz'}
                      </Link>
                      <p className="text-sm text-muted">{formatDateTime(row.started_at)}</p>
                    </div>
                    {row.status === 'graded' ? (
                      <span className="font-semibold text-heading">
                        {row.score} of {row.max_score} ({percent(row.score, row.max_score)}%)
                      </span>
                    ) : (
                      <Badge tone="sun">
                        {row.status === 'grading' ? 'Waiting for marks' : 'Not finished'}
                      </Badge>
                    )}
                    {row.quiz?.owner_id === me.id && !row.assignment_id && (
                      <div className="flex gap-2">
                        {row.status === 'graded' && (
                          <Button
                            variant="secondary"
                            size="small"
                            busy={retake.isPending && retake.variables === row.quiz_id}
                            onClick={() => retake.mutate(row.quiz_id)}
                          >
                            Retake
                          </Button>
                        )}
                        <ConfirmButton
                          label="Delete"
                          title="Delete this quiz?"
                          confirm="Delete quiz"
                          busy={remove.isPending && remove.variables === row.quiz_id}
                          onConfirm={() => remove.mutate(row.quiz_id)}
                        >
                          Its questions, answers and every attempt at it will be removed for good.
                          Your topic progress stays.
                        </ConfirmButton>
                      </div>
                    )}
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="No quizzes yet">
              Start a practice set and your results will be kept here.
            </Empty>
          )
        }
      </Loaded>
    </Page>
  )
}
