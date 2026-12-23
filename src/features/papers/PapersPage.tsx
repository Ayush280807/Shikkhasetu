import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Empty, Loaded } from '@/components/ui/feedback'
import { Card, List, Page, Pager, RowLink, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { loadPage } from '@/lib/data'
import { plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { examName } from './analyse'
import {
  type FullPaper,
  type GroupSummary,
  isOpen,
  reportPath,
  type Sharing,
  useGroups,
  useWork,
} from './papers'

const sharingStates: Record<Sharing, [text: string, tone: BadgeTone]> = {
  private: ['Private', 'outline'],
  requested: ['Waiting for a review', 'sun'],
  approved: ['Shared', 'teal'],
  rejected: ['Not shared', 'outline'],
}
export function SharingBadge({ sharing }: { sharing: Sharing }) {
  const [text, tone] = sharingStates[sharing]
  return <Badge tone={tone}>{text}</Badge>
}

type Row = Pick<
  FullPaper,
  | 'id'
  | 'subject_name'
  | 'subject_code'
  | 'exam_year'
  | 'exam_session'
  | 'status'
  | 'is_sorted'
  | 'problem'
  | 'sharing'
>
const progress = (paper: Row) =>
  paper.status === 'uploading'
    ? 'The upload was not finished. Add this paper again.'
    : paper.status === 'reading'
      ? 'Reading the pages'
      : paper.status === 'sorting'
        ? 'Finding the questions'
        : paper.status === 'failed'
          ? 'Needs your help: no questions were found'
          : isOpen(paper)
            ? 'Ready. Topics are still being added'
            : 'Ready'
const SIZE = 20

export function PapersPage() {
  const me = useMe()
  const [page, setPage] = useState(0)
  const groups = useGroups()
  const own = useQuery({
    queryKey: ['papers', 'own', page],
    placeholderData: (before) => before,
    queryFn: () =>
      loadPage<Row>(
        db()
          .from('past_papers')
          .select(
            'id, subject_name, subject_code, exam_year, exam_session, status, is_sorted, problem, sharing',
            { count: 'exact' },
          )
          .eq('user_id', me.id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(page * SIZE, page * SIZE + SIZE - 1),
      ),
  })
  useWork(own.data?.rows.some(isOpen) ?? false)

  return (
    <Page
      title="PYQ Analysis — Prepare Smarter, Not Harder"
      intro="Add previous question papers and see what was really asked: repeated questions, important topics, marks and patterns. Then practise with them."
      actions={<ButtonLink to="/app/papers/add">Add papers</ButtonLink>}
    >
      <Loaded query={groups}>
        {(list) => {
          const ready = list.filter((group) => group.ready > 0)
          const empty = list.filter((group) => !group.ready)
          return (
            <>
              {ready.length > 0 && (
                <Section title="Your reports">
                  <List>
                    {ready.map((group) => (
                      <li key={group.university_id + group.key}>
                        <RowLink to={reportPath(group)} aside={plural(group.ready, 'paper')}>
                          <GroupText group={group} />
                        </RowLink>
                      </li>
                    ))}
                  </List>
                </Section>
              )}
              {!ready.length && <HowItWorks />}
              {empty.length > 0 && (
                <Section title="Subjects without papers">
                  <List>
                    {empty.map((group) => (
                      <li key={group.university_id + group.key}>
                        <RowLink
                          to={`/app/papers/add${group.subject_id ? `?subject=${group.subject_id}` : ''}`}
                          aside="Add papers"
                        >
                          <GroupText group={group} />
                        </RowLink>
                      </li>
                    ))}
                  </List>
                </Section>
              )}
            </>
          )
        }}
      </Loaded>
      <Section title="Papers you added">
        <Loaded query={own}>
          {({ rows, total }) =>
            total ? (
              <>
                <List>
                  {rows.map((paper) => (
                    <li key={paper.id}>
                      <RowLink
                        to={`/app/papers/${paper.id}`}
                        aside={<SharingBadge sharing={paper.sharing} />}
                      >
                        <span className="block font-semibold break-words text-heading">
                          {paper.subject_name}, {examName(paper)}
                        </span>
                        <span className="block text-sm text-muted">{progress(paper)}</span>
                      </RowLink>
                    </li>
                  ))}
                </List>
                <Pager page={page} size={SIZE} total={total} onChange={setPage} />
              </>
            ) : (
              <Empty title="You have not added a paper yet">
                A PDF or clear photos of the pages are enough.
              </Empty>
            )
          }
        </Loaded>
      </Section>
    </Page>
  )
}

function GroupText({ group }: { group: GroupSummary }) {
  const { name, code, university, years } = group
  const span = years.length > 1 ? `${years[0]} to ${years.at(-1)}` : years[0]
  return (
    <>
      <span className="block font-semibold break-words text-heading">{name}</span>
      <span className="block text-sm text-muted">
        {[code, university, span].filter(Boolean).join(', ')}
      </span>
    </>
  )
}

const steps = [
  ['Add papers', 'PDFs, scans or photos. Three or more years give a much better picture.'],
  ['Check the text', 'Compare the questions with the pages, and correct what was read wrongly.'],
  ['Read your report', 'Repeated questions, topics, marks and patterns, each with its years.'],
  ['Practise', 'By topic, numericals only, or a complete mock paper with a clock.'],
]
function HowItWorks() {
  return (
    <Card>
      <ol className="grid gap-6 sm:grid-cols-2">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-bold text-accent"
            >
              {i + 1}
            </span>
            <span>
              <span className="block font-semibold text-heading">{title}</span>
              <span className="text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-muted">
        The report counts what earlier papers asked. Nobody knows the next paper, and we never claim
        to.
      </p>
    </Card>
  )
}
