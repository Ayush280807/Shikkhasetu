import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { StateBadge } from '@/components/StateBadge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Empty, Loaded } from '@/components/ui/feedback'
import { List, Page, Pager, RowLink, TabLinks } from '@/components/ui/Page'
import { loadPage } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { db } from '@/lib/supabase'
import { examName } from './analyse'
import type { FullPaper } from './papers'

const tabs = [
  { key: 'requested', label: 'To review' },
  { key: 'approved', label: 'Shared' },
  { key: 'rejected', label: 'Turned down' },
]
type Row = Pick<
  FullPaper,
  | 'id'
  | 'subject_name'
  | 'subject_code'
  | 'course'
  | 'exam_year'
  | 'exam_session'
  | 'verification'
  | 'created_at'
  | 'universities'
>
const SIZE = 30

/** For reviewers and administrators. Private papers never appear here. */
export function PapersToReview() {
  const [params] = useSearchParams()
  const tab = tabs.find((t) => t.key === params.get('show'))?.key ?? 'requested'
  return (
    <Page
      title="Question papers"
      intro="Students can offer their papers to everyone. Compare the questions with the pages before you approve one."
      actions={
        <ButtonLink to="/app/papers/add" variant="secondary">
          Add papers
        </ButtonLink>
      }
    >
      <div className="grid gap-6">
        <TabLinks
          label="Papers by state"
          current={tab}
          tabs={tabs.map((t) => ({ ...t, to: `?show=${t.key}` }))}
        />
        <Papers key={tab} sharing={tab} />
      </div>
    </Page>
  )
}

function Papers({ sharing }: { sharing: string }) {
  const [page, setPage] = useState(0)
  const papers = useQuery({
    queryKey: ['papers', 'review', sharing, page],
    placeholderData: (before) => before,
    queryFn: () =>
      loadPage<Row>(
        db()
          .from('past_papers')
          .select(
            'id, subject_name, subject_code, course, exam_year, exam_session, verification, created_at, universities (short_name)',
            { count: 'exact' },
          )
          .eq('sharing', sharing)
          // The oldest request comes first, and otherwise the newest paper.
          .order('created_at', { ascending: sharing === 'requested' })
          .order('id')
          .range(page * SIZE, page * SIZE + SIZE - 1),
      ),
  })
  return (
    <Loaded query={papers}>
      {({ rows, total }) =>
        total ? (
          <div>
            <List>
              {rows.map((paper) => (
                <li key={paper.id}>
                  <RowLink
                    to={`/admin/papers/${paper.id}`}
                    aside={
                      sharing === 'approved' ? (
                        <StateBadge state={paper.verification} />
                      ) : (
                        formatDate(paper.created_at)
                      )
                    }
                  >
                    <span className="block font-semibold break-words text-heading">
                      {paper.subject_name}, {examName(paper)}
                    </span>
                    <span className="block text-sm text-muted">
                      {[paper.subject_code, paper.course, paper.universities.short_name]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </RowLink>
                </li>
              ))}
            </List>
            <Pager page={page} size={SIZE} total={total} onChange={setPage} />
          </div>
        ) : (
          <Empty
            title={
              sharing === 'requested' ? 'No paper is waiting for a review' : 'Nothing here yet'
            }
          />
        )
      }
    </Loaded>
  )
}
