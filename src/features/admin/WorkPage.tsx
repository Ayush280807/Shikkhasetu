import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ActionError, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Page, Section, Stat, Stats } from '@/components/ui/Page'
import { Table } from '@/components/ui/Table'
import { load, useAction } from '@/lib/data'
import { formatAgo, formatCount, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { timerState, useWork } from './figures'

const kinds: Record<string, string> = {
  read_page: 'Read a page of a question paper',
  sort_paper: 'Sort questions by topic',
  check_source: 'Read an official page',
  clean_up: 'Remove unfinished uploads',
}
/** Why work waits or has failed. Codes without an entry are shown as they are. */
const reasons: Record<string, string> = {
  busy: 'The AI service was busy',
  minute: 'Too many requests to the AI in one minute',
  day: 'The daily limit of this person was reached',
  month: 'The monthly limit of this person was reached',
  failures: 'Too many AI requests failed one after the other',
  budget: 'The AI budget of this month is used up',
  disabled: 'The AI is switched off',
  paused: 'This AI feature is switched off',
  not_connected: 'The key of the AI service is missing or wrong',
  ai_failed: 'The AI service did not answer',
  blocked: 'The AI refused to work on it',
  account: 'The account is not active',
  gone: 'The record was deleted in the meantime',
  too_long: 'The text was too long for the AI',
  too_many: 'A limit was reached',
  no_answer: 'The website did not answer',
  no_page: 'The address leads to a file and not to a page',
  no_public_address: 'The website has no public address',
  other_host: 'The address leads to another website',
  address: 'The address is not correct',
  redirects: 'The website sends its visitors in a circle',
  robots: 'The website does not allow programs',
  too_large: 'The page is too large',
  empty: 'No notices were found on the page',
  server: 'A mistake on our side',
}

/** Work that the server does on its own. Only numbers and codes, never what somebody uploaded. */
export function WorkPage() {
  const work = useWork()
  const retry = useAction((kind: string) =>
    load<number>(db().rpc('admin_retry_jobs', { p_kind: kind })),
  )
  return (
    <Page
      title="Background work"
      intro="The server reads question papers and official pages on its own. You see how much is waiting and why something failed, but not what people uploaded."
    >
      <Loaded query={work}>
        {(data) => {
          const [isFine, timer] = timerState(data)
          const sum = (key: 'waiting' | 'running' | 'done_24h' | 'failed') =>
            data.kinds.reduce((total, kind) => total + kind[key], 0)
          return (
            <>
              <Notice tone={isFine ? 'info' : 'warning'}>
                <p>{timer}</p>
                <p>
                  {data.last_run
                    ? `The server was started ${formatAgo(data.last_run)}, and ${plural(data.runs_24h, 'time')} in 24 hours.`
                    : 'It has not started the server so far.'}
                </p>
              </Notice>
              <Stats>
                <Stat label="Waiting" value={formatCount(sum('waiting'))} />
                <Stat label="Running" value={formatCount(sum('running'))} />
                <Stat label="Done" value={formatCount(sum('done_24h'))} note="in 24 hours" />
                <Stat label="Failed" value={formatCount(sum('failed'))} note="in 30 days" />
              </Stats>
              <Section title="Kinds of work">
                <ActionError error={retry.error} />
                {retry.isSuccess && (
                  <Notice tone="success" className="mb-4">
                    {retry.data
                      ? `${plural(retry.data, 'piece')} of work ${retry.data === 1 ? 'is' : 'are'} tried again.`
                      : 'There was nothing left to try again.'}
                  </Notice>
                )}
                {data.kinds.length ? (
                  <Table
                    label="Kinds of work"
                    headings={['Work', 'Waiting', 'Running', 'Done in 24 hours', 'Failed', '']}
                    rows={data.kinds.map((row) => [
                      <>
                        {kinds[row.kind] ?? row.kind}
                        {row.oldest && (
                          <span className="block text-sm font-normal text-muted">
                            The oldest came {formatAgo(row.oldest)}
                          </span>
                        )}
                      </>,
                      formatCount(row.waiting),
                      formatCount(row.running),
                      formatCount(row.done_24h),
                      formatCount(row.failed),
                      row.failed > 0 && (
                        <Button
                          variant="secondary"
                          size="small"
                          aria-label={`Try again: ${kinds[row.kind] ?? row.kind}`}
                          busy={retry.isPending && retry.variables === row.kind}
                          onClick={() => retry.mutate(row.kind)}
                        >
                          Try again
                        </Button>
                      ),
                    ])}
                  />
                ) : (
                  <Empty title="Nothing to do so far">
                    Work appears here when a student adds a question paper, or when an official page
                    is due.
                  </Empty>
                )}
              </Section>
              {data.problems.length > 0 && (
                <Section title="Why it waits or failed">
                  <Table
                    label="Problems of the background work"
                    headings={['Problem', 'Work', 'State', 'Number', 'Last time']}
                    rows={data.problems.map((row) => [
                      reasons[row.code] ?? `Error “${row.code}”`,
                      kinds[row.kind] ?? row.kind,
                      row.is_waiting ? 'Waits for another try' : 'Failed',
                      formatCount(row.jobs),
                      formatAgo(row.last_at),
                    ])}
                  />
                </Section>
              )}
              <p className="text-muted">
                Problems with a single official page are shown under{' '}
                <Link to="/admin/news/sources" className="text-link">
                  Official pages
                </Link>
                , and documents that could not be prepared under{' '}
                <Link to="/admin/documents?status=failed" className="text-link">
                  Documents
                </Link>
                .
              </p>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}
