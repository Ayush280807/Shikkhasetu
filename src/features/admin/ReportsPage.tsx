import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, Empty, Loaded } from '@/components/ui/feedback'
import { Segmented, TextArea } from '@/components/ui/fields'
import { Card, Page, Pager } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { useAddress } from '@/lib/address'
import { load, loadPage, useAction } from '@/lib/data'
import { formatDateTime } from '@/lib/format'
import { db } from '@/lib/supabase'

type Report = {
  id: string
  excerpt: string
  reason: string
  status: string
  resolution: string
  created_at: string
  question_id: string | null
  exam_question_id: string | null
  person_id: string | null
}
const SIZE = 20

export function ReportsPage() {
  const { get, set, page, setPage } = useAddress()
  const isAdmin = useMe().roles.includes('admin')
  const status = get('status') === 'resolved' ? 'resolved' : 'open'
  const person = get('person')
  const reports = useQuery({
    queryKey: ['reports', status, person, page],
    queryFn: () => {
      let query = db().from('content_reports').select('*', { count: 'exact' }).eq('status', status)
      if (person) query = query.eq('person_id', person)
      return loadPage<Report>(
        query.order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1),
      )
    },
  })
  const resolve = useAction((input: { id: string; resolution: string }) =>
    load(db().rpc('resolve_report', { p_report: input.id, p_resolution: input.resolution })),
  )
  return (
    <Page
      title="Reports"
      intro={`Problems that people reported in AI answers and questions${isAdmin ? ', and with people in a class' : ''}. You see only the reported text.`}
    >
      {person && (
        <p>
          Only reports about one person are shown.{' '}
          <Link to="/admin/reports" className="text-link">
            Show all
          </Link>
        </p>
      )}
      <Segmented
        legend="Show"
        className="max-w-xs"
        value={status}
        onChange={(status) => set({ status })}
        options={[
          ['open', 'Open'],
          ['resolved', 'Resolved'],
        ]}
      />
      <ActionError error={resolve.error} />
      <Loaded query={reports}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <ul className="grid gap-4">
                {rows.map((report) => (
                  <li key={report.id}>
                    <Card>
                      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                        <Badge tone="outline">
                          {report.person_id
                            ? 'Person'
                            : report.exam_question_id
                              ? 'Important question'
                              : report.question_id
                                ? 'Question'
                                : 'Tutor answer'}
                        </Badge>
                        {formatDateTime(report.created_at)}
                        {report.exam_question_id && (
                          <Link
                            to={`/admin/important-questions?question=${report.exam_question_id}`}
                            className="text-link"
                          >
                            Open the question
                          </Link>
                        )}
                        {report.person_id && (
                          <Link to={`/admin/users/${report.person_id}`} className="text-link">
                            Open the account
                          </Link>
                        )}
                      </p>
                      <p className="mt-2 font-semibold break-words text-heading">{report.reason}</p>
                      <blockquote
                        className="mt-3 max-h-60 overflow-y-auto border-l-3 border-edge pl-4 break-words whitespace-pre-wrap text-muted"
                        tabIndex={0}
                      >
                        {report.excerpt}
                      </blockquote>
                      {report.status === 'open' ? (
                        <form
                          className="mt-4 grid gap-3"
                          onSubmit={(event) => {
                            event.preventDefault()
                            resolve.mutate({
                              id: report.id,
                              resolution: new FormData(event.currentTarget).get(
                                'resolution',
                              ) as string,
                            })
                          }}
                        >
                          <TextArea
                            label="What was done"
                            name="resolution"
                            rows={2}
                            required
                            maxLength={1000}
                          />
                          <Button
                            type="submit"
                            size="small"
                            variant="secondary"
                            className="justify-self-start"
                            busy={resolve.isPending && resolve.variables.id === report.id}
                          >
                            Mark as resolved
                          </Button>
                        </form>
                      ) : (
                        <p className="mt-3">
                          <strong>Resolved:</strong> {report.resolution}
                        </p>
                      )}
                    </Card>
                  </li>
                ))}
              </ul>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title={status === 'open' ? 'No open reports' : 'Nothing resolved yet'} />
          )
        }
      </Loaded>
    </Page>
  )
}
