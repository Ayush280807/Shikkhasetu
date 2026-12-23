import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Bookmark, CircleCheck, MessageCircleQuestion } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { StateBadge } from '@/components/StateBadge'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { RankedBars } from '@/components/ui/Charts'
import { ActionError, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select } from '@/components/ui/fields'
import { Card, Meter, Page, Section, Stat, Stats, TabLinks } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { OfficialPattern } from '@/features/student/OfficialPattern'
import { useOpenQuiz } from '@/features/student/PracticePage'
import { load, useAction } from '@/lib/data'
import { difficulties, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import {
  type Analysis,
  analyse,
  type Evidence,
  examName,
  type Item,
  type Label,
  labels,
  mockPaper,
  type Place,
} from './analyse'
import { kinds, type Mark, type PaperGroup, useGroup, useMarks, useQuestions } from './papers'

const tabs = [
  ['questions', 'Questions'],
  ['topics', 'Topics and units'],
  ['pattern', 'Marks and pattern'],
  ['papers', 'Papers'],
] as const
const back = { to: '/app/papers', label: 'PYQ analysis' }

export function ReportPage() {
  const [params] = useSearchParams()
  const [university, subject] = [params.get('university') ?? '', params.get('subject') ?? '']
  const group = useGroup(university, subject)
  return (
    <Loaded query={group}>
      {(data) =>
        data?.papers.some((paper) => paper.status === 'ready') ? (
          <Report key={university + subject} group={data} />
        ) : (
          <Page title={data?.subject.name ?? 'Report not found'} back={back}>
            <Empty title="There is no finished paper of this subject yet">
              <Link to="/app/papers/add" className="text-link">
                Add papers
              </Link>
            </Empty>
          </Page>
        )
      }
    </Loaded>
  )
}

function Report({ group }: { group: PaperGroup }) {
  const [params] = useSearchParams()
  const tab = tabs.find(([key]) => key === params.get('part'))?.[0] ?? 'questions'
  const ready = useMemo(() => group.papers.filter((paper) => paper.status === 'ready'), [group])
  // Papers written under another syllabus wait until the student decides to compare them.
  const [left, setLeft] = useState(() =>
    ready.filter((paper) => paper.same_syllabus === false).map((paper) => paper.id),
  )
  const questions = useQuestions(ready.map((paper) => paper.id))
  const marks = useMarks()
  const analysis = useMemo(
    () =>
      questions.data &&
      analyse(
        group,
        ready.map((paper) => paper.id).filter((id) => !left.includes(id)),
        questions.data,
      ),
    [group, ready, left, questions.data],
  )
  const years = analysis?.papers.map((paper) => paper.exam_year) ?? []
  const link = (part: string) => {
    const query = new URLSearchParams(params)
    query.set('part', part)
    return `?${query}`
  }
  return (
    <Page
      wide
      back={back}
      title={group.subject.name}
      intro={
        <>
          <p>
            Upcoming Semester Examination Preparation Report
            {years.length > 0 &&
              `, from ${plural(years.length, 'paper')} of ${group.university.short_name} (${
                years.at(-1) === years[0] ? years[0] : `${years.at(-1)} to ${years[0]}`
              })`}
            .
          </p>
          <p className="mt-1.5 text-sm">
            Everything here is counted from these papers. It does not predict the next paper, so
            study your whole syllabus.
          </p>
        </>
      }
      actions={
        <ButtonLink
          variant="secondary"
          to={`/app/papers/add${group.subject.id ? `?subject=${group.subject.id}` : ''}`}
        >
          Add papers
        </ButtonLink>
      }
    >
      <Loaded query={{ ...questions, data: analysis } as never}>
        {(found: Analysis) => (
          <>
            {found.papers.length > 0 && <Summary analysis={found} marks={marks.data} />}
            {found.warnings.length > 0 && (
              <Notice tone="warning">
                {found.warnings.length === 1 ? (
                  found.warnings[0]
                ) : (
                  <ul className="grid list-disc gap-1.5 pl-5">
                    {found.warnings.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                )}
              </Notice>
            )}
            <div className="grid gap-7">
              <TabLinks
                label="Parts of the report"
                current={tab}
                tabs={tabs.map(([key, label]) => ({ key, label, to: link(key) }))}
              />
              {tab === 'papers' ? (
                <Papers group={group} left={left} onChange={setLeft} />
              ) : !found.papers.length ? (
                <Empty title="No paper is chosen">
                  <p>
                    {left.length
                      ? 'These papers were written under another syllabus. You can still compare them.'
                      : 'Choose the papers that you want to compare.'}
                  </p>
                  <Link to={link('papers')} className="text-link">
                    Choose papers
                  </Link>
                </Empty>
              ) : tab === 'topics' ? (
                <Topics group={group} analysis={found} marks={marks.data} />
              ) : tab === 'pattern' ? (
                <Pattern analysis={found} syllabus={group.syllabus} />
              ) : (
                <Questions group={group} analysis={found} marks={marks.data} />
              )}
            </div>
          </>
        )}
      </Loaded>
    </Page>
  )
}

/** A repeated question can stand under two topics, when they were named differently. */
const isOn = (item: Item, topic: string) =>
  item.places.some(({ question }) => question.topic === topic)
type Marks = Map<string, Mark> | undefined
const has = (item: Item, marks: Marks, what: 'is_saved' | 'is_done') =>
  item.places.some(({ question }) => marks?.get(question.id)?.[what])

function Summary({ analysis, marks }: { analysis: Analysis; marks: Marks }) {
  const { items, papers, topics } = analysis
  return (
    <Stats>
      <Stat label="Different questions" value={items.length} />
      <Stat label="Asked more than once" value={items.filter((i) => i.places.length > 1).length} />
      <Stat
        label="Topics"
        value={topics.length}
        note={
          papers.length > 2
            ? `${topics.filter((t) => t.evidence === 'strong').length} in most papers`
            : undefined
        }
      />
      <Stat label="You finished" value={items.filter((i) => has(i, marks, 'is_done')).length} />
    </Stats>
  )
}

// Practice -----------------------------------------------------------------------------

/** Opens a practice of these questions. A time makes it a test with a clock. */
function usePractice(group: PaperGroup) {
  const open = useOpenQuiz()
  return useAction(
    async ({ ids, title, minutes }: { ids: string[]; title: string; minutes?: number }) =>
      open(
        await load<string>(
          db().rpc('create_paper_practice', {
            p_questions: ids,
            p_title: `${title}: ${group.subject.name}`.slice(0, 160),
            p_minutes: minutes ?? null,
          }),
        ),
      ),
  )
}

function MockPaper({ group, analysis }: { group: PaperGroup; analysis: Analysis }) {
  const practice = usePractice(group)
  const pattern = group.syllabus?.checked ? group.syllabus.pattern : null
  // A new draw for every visit, and again after each press on the button.
  const [mock, setMock] = useState(() => mockPaper(analysis, pattern))
  if (!mock) return null
  return (
    <Card className="grid content-start justify-items-start gap-3">
      <h2 className="text-xl font-bold">Mock paper</h2>
      <p>
        {plural(mock.questions.length, 'question')} for {plural(mock.marks, 'mark')} in{' '}
        {mock.minutes} minutes, with {mock.basis}. All of them were really asked.
      </p>
      {mock.missing.map((text) => (
        <p key={text} className="text-sm text-muted">
          {text}
        </p>
      ))}
      <ActionError error={practice.error} />
      <div className="flex flex-wrap gap-3">
        <Button
          size="small"
          busy={practice.isPending}
          onClick={() =>
            practice.mutate({
              ids: mock.questions.map((q) => q.id),
              title: 'Mock paper',
              minutes: mock.minutes,
            })
          }
        >
          Start the mock paper
        </Button>
        <Button
          size="small"
          variant="secondary"
          onClick={() => setMock(mockPaper(analysis, pattern))}
        >
          Choose other questions
        </Button>
      </div>
    </Card>
  )
}

// Questions ----------------------------------------------------------------------------

const tones: Record<Label, BadgeTone> = {
  frequent: 'navy',
  strong: 'navy',
  priority: 'teal',
  historic: 'teal',
  worth: 'outline',
}
const evidences: Record<Evidence, string> = {
  strong: 'Strong evidence',
  medium: 'Some evidence',
  limited: 'Limited evidence',
}

/** Repeated questions, and the two best ones of every topic that most papers asked. */
function important(items: Item[]) {
  const seen = new Map<string, number>()
  return items.filter((item) => {
    if (item.places.length > 1) return true
    if (item.label !== 'priority') return false
    const before = seen.get(item.topic) ?? 0
    seen.set(item.topic, before + 1)
    return before < 2
  })
}
const views = {
  important: 'Very important questions',
  all: 'All questions',
  long: 'Long answers',
  short: 'Short answers',
  one: 'One or two marks',
  numerical: 'Numericals',
  derivation: 'Derivations and proofs',
  program: 'Programs and algorithms',
  repeated: 'Asked more than once',
  saved: 'Saved by me',
  open: 'Not finished yet',
}
type View = keyof typeof views
const inView = (item: Item, view: View, marks: Marks) =>
  view === 'long' || view === 'short' || view === 'one'
    ? item.length === view
    : view === 'numerical' || view === 'derivation' || view === 'program'
      ? item.question.kind === view
      : view === 'repeated'
        ? item.places.length > 1
        : view === 'saved'
          ? has(item, marks, 'is_saved')
          : view === 'open'
            ? !has(item, marks, 'is_done')
            : true
const STEP = 20

function Questions({
  group,
  analysis,
  marks,
}: {
  group: PaperGroup
  analysis: Analysis
  marks: Marks
}) {
  const [params, setParams] = useSearchParams()
  const chosen = params.get('show') as View
  const best = important(analysis.items)
  const view: View = chosen in views ? chosen : best.length ? 'important' : 'all'
  const topic = params.get('topic') ?? ''
  const evidence = params.get('evidence') ?? ''
  const difficulty = params.get('difficulty') ?? ''
  const [most, setMost] = useState(STEP)
  const practice = usePractice(group)
  const filter = (name: string, value: string) => {
    const query = new URLSearchParams(params)
    if (value) query.set(name, value)
    else query.delete(name)
    setMost(STEP)
    setParams(query, { replace: true, preventScrollReset: true })
  }
  const found = (view === 'important' ? best : analysis.items).filter(
    (item) =>
      inView(item, view, marks) &&
      (!topic || isOn(item, topic)) &&
      (!evidence || item.evidence === evidence) &&
      (!difficulty || String(item.question.difficulty) === difficulty),
  )
  const some = found.filter((item) => !has(item, marks, 'is_done')).slice(0, 10)
  const units = new Map(group.units.map((unit) => [unit.id, `Unit ${unit.number}`]))
  return (
    <div className="grid min-w-0 gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="grid content-start gap-4">
          <h2 className="text-xl font-bold">Choose questions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Show"
              value={view}
              onChange={(event) => filter('show', event.target.value)}
              options={Object.entries(views)}
            />
            <Select
              label="Topic"
              value={topic}
              onChange={(event) => filter('topic', event.target.value)}
              options={[
                ['', 'All topics'],
                ...analysis.topics
                  .map((t) => t.name)
                  .sort((a, b) => a.localeCompare(b))
                  .map((name) => [name, name] as const),
              ]}
            />
            <Select
              label="Evidence"
              value={evidence}
              onChange={(event) => filter('evidence', event.target.value)}
              options={[['', 'Any'], ...Object.entries(evidences)]}
            />
            <Select
              label="Difficulty"
              value={difficulty}
              onChange={(event) => filter('difficulty', event.target.value)}
              options={[['', 'Any'], ...Object.entries(difficulties)]}
            />
          </div>
          <Button
            size="small"
            variant="secondary"
            className="justify-self-start"
            busy={practice.isPending}
            disabled={!some.length}
            onClick={() =>
              practice.mutate({
                ids: some.map((item) => item.id),
                title: topic || views[view],
              })
            }
          >
            {some.length ? `Practise ${plural(some.length, 'question')}` : 'Nothing to practise'}
          </Button>
          <ActionError error={practice.error} />
        </Card>
        <MockPaper group={group} analysis={analysis} />
      </div>
      <Section title={`${views[view]}: ${found.length}`}>
        {found.length ? (
          <>
            <ol className="grid gap-4">
              {found.slice(0, most).map((item) => (
                <li key={item.id}>
                  <QuestionCard
                    item={item}
                    group={group}
                    unit={item.unit ? units.get(item.unit) : undefined}
                    marks={marks}
                  />
                </li>
              ))}
            </ol>
            {found.length > most && (
              <Button
                variant="secondary"
                className="mt-5"
                onClick={() => setMost((before) => before + STEP)}
              >
                Show more questions
              </Button>
            )}
          </>
        ) : (
          <Empty title="No question fits these choices" />
        )}
      </Section>
    </div>
  )
}

const placeName = ({ paper, question }: Place) =>
  `${examName(paper)}${question.number && `, question ${question.number}`}`

/** Saves a question for later or marks it as finished, and shows it at once. */
function useMark(item: Item, marks: Marks) {
  const queries = useQueryClient()
  return useMutation({
    mutationFn: async (change: Partial<Pick<Mark, 'is_saved' | 'is_done'>>) => {
      const all = item.places.map((place) => place.question.id)
      const known = all.filter((id) => marks?.has(id))
      if (known.length)
        await load(db().from('question_marks').update(change).in('question_id', known))
      else
        await load(
          db()
            .from('question_marks')
            .insert({ question_id: item.id, is_saved: false, is_done: false, ...change }),
        )
      queries.setQueryData<Map<string, Mark>>(['papers', 'marks'], (old) => {
        const next = new Map(old)
        for (const id of known.length ? known : [item.id])
          next.set(id, {
            ...(next.get(id) ?? { question_id: id, is_saved: false, is_done: false }),
            ...change,
          })
        return next
      })
    },
  })
}

function QuestionCard({
  item,
  group,
  unit,
  marks,
}: {
  item: Item
  group: PaperGroup
  unit?: string
  marks: Marks
}) {
  const { question: q } = item
  const mark = useMark(item, marks)
  const isSaved = has(item, marks, 'is_saved')
  const isDone = has(item, marks, 'is_done')
  const facts = [
    q.marks !== null && plural(q.marks, 'mark'),
    kinds[q.kind],
    unit,
    item.topic,
    difficulties[q.difficulty],
  ]
  const query = new URLSearchParams({
    mode: 'explain',
    ...(group.subject.id && { subject: group.subject.id }),
  })
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
        <Badge tone={tones[item.label]}>{labels[item.label]}</Badge>
        <span>{facts.filter(Boolean).join(', ')}</span>
      </div>
      {q.context && (
        <div className="mb-2 border-l-3 border-line pl-3 text-muted">
          <RichText>{q.context}</RichText>
        </div>
      )}
      <RichText>{q.prompt}</RichText>
      <p className="mt-3 text-muted">
        <strong className="font-semibold text-heading">{evidences[item.evidence]}.</strong>{' '}
        {item.reason}
      </p>
      <details className="mt-1 soft-open">
        <summary className="w-fit cursor-pointer py-2 font-semibold text-accent">
          Where it was asked
        </summary>
        <ul className="grid gap-1.5 pb-2">
          {item.places.map((place) => (
            <li key={place.question.id}>
              <PlaceLink place={place} />
            </li>
          ))}
          {item.similar.map((place) => (
            <li key={place.question.id}>
              <PlaceLink place={place} />
              <span className="text-muted">
                , similar: {place.question.prompt.replace(/\s+/g, ' ').slice(0, 140)}
              </span>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-2 flex flex-wrap gap-2 print:hidden">
        <Button
          variant="quiet"
          size="small"
          aria-pressed={isSaved}
          disabled={mark.isPending}
          onClick={() => mark.mutate({ is_saved: !isSaved })}
        >
          <Bookmark aria-hidden="true" className={`size-5 ${isSaved ? 'fill-current' : ''}`} />
          {isSaved ? 'Saved' : 'Save'}
        </Button>
        <Button
          variant="quiet"
          size="small"
          aria-pressed={isDone}
          disabled={mark.isPending}
          onClick={() => mark.mutate({ is_done: !isDone })}
        >
          <CircleCheck aria-hidden="true" className="size-5" />
          {isDone ? 'Finished' : 'Mark as finished'}
        </Button>
        <Link
          to={`/app/tutor?${query}`}
          state={{
            send: `Show me how to answer this examination question${q.marks ? ` for ${plural(q.marks, 'mark')}` : ''}:\n\n${[q.context, q.prompt].filter(Boolean).join('\n\n')}`,
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-semibold text-accent hover:bg-raised sm:min-h-10"
        >
          <MessageCircleQuestion aria-hidden="true" className="size-5" />
          Ask the tutor
        </Link>
      </div>
      <ActionError error={mark.error} />
    </Card>
  )
}

/** A shared paper has no page of its own for students, so only the own ones can be opened. */
const PlaceLink = ({ place }: { place: Place }) =>
  place.paper.is_own ? (
    <Link to={`/app/papers/${place.paper.id}`} className="text-link">
      {placeName(place)}
    </Link>
  ) : (
    <span>{placeName(place)}</span>
  )

// Topics -------------------------------------------------------------------------------

function Topics({
  group,
  analysis,
  marks,
}: {
  group: PaperGroup
  analysis: Analysis
  marks: Marks
}) {
  const { papers, topics, units, items, unasked, rare } = analysis
  const [isAll, setIsAll] = useState(false)
  const practice = usePractice(group)
  const [params] = useSearchParams()
  const link = (name: string) => {
    const query = new URLSearchParams(params)
    query.set('part', 'questions')
    query.set('show', 'all')
    query.set('topic', name)
    return `?${query}`
  }
  if (!topics.length)
    return (
      <Empty title="The questions have no topics yet">
        Topics are added while the AI is free. You can also add them on the page of each paper.
      </Empty>
    )
  const asked = (topic: string, paper: string) => {
    const some = items.flatMap((item) =>
      item.places.filter((p) => p.paper.id === paper && p.question.topic === topic),
    )
    return { count: some.length, marks: some.reduce((sum, p) => sum + (p.question.marks ?? 0), 0) }
  }
  const cells = new Map(
    topics.flatMap((topic) =>
      papers.map((paper) => [`${topic.name} ${paper.id}`, asked(topic.name, paper.id)] as const),
    ),
  )
  const most = Math.max(...[...cells.values()].map((cell) => cell.marks), 1)
  const shown = isAll ? topics : topics.slice(0, 12)
  return (
    <div className="grid min-w-0 gap-9">
      <Section title="What to revise first">
        <p className="mb-4 max-w-3xl text-muted">
          The order comes from three facts: how many papers asked a topic, its share of the marks,
          and how many of its questions came back. Each number shows the marks of that year.
        </p>
        <ActionError error={practice.error} />
        <div
          className="relative overflow-x-auto panel"
          role="region"
          aria-label="Topics by year"
          tabIndex={0}
        >
          <table className="w-full min-w-max text-left">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th scope="col" className="px-5 py-3 font-semibold">
                  Topic
                </th>
                {papers.map((paper) => (
                  <th key={paper.id} scope="col" className="px-2 py-3 text-center font-semibold">
                    {examName(paper)}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3 font-semibold">
                  Finished
                </th>
                <td className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map((topic, i) => {
                const own = items.filter((item) => isOn(item, topic.name))
                const done = own.filter((item) => has(item, marks, 'is_done')).length
                return (
                  <tr key={topic.name} className="border-b border-line last:border-0">
                    <th scope="row" className="max-w-72 min-w-48 px-5 py-2.5 font-normal">
                      <span className="flex gap-2.5">
                        <span className="text-muted tabular-nums">{i + 1}.</span>
                        <span className="min-w-0">
                          <Link
                            to={link(topic.name)}
                            className="font-semibold break-words text-link"
                          >
                            {topic.name}
                          </Link>
                          <span className="block text-sm text-muted">
                            {topic.papers.length} of {plural(papers.length, 'paper')},{' '}
                            {Math.round(100 * topic.share)}% of the marks
                          </span>
                        </span>
                      </span>
                    </th>
                    {papers.map((paper) => {
                      const cell = cells.get(`${topic.name} ${paper.id}`)!
                      return (
                        <td key={paper.id} className="p-1 text-center tabular-nums">
                          <span
                            className="block rounded-md px-3 py-2 text-heading"
                            style={
                              cell.count
                                ? {
                                    background: `color-mix(in oklab, var(--color-mark) ${Math.round(10 + (35 * cell.marks) / most)}%, transparent)`,
                                  }
                                : undefined
                            }
                          >
                            {cell.count ? (
                              cell.marks || 'asked'
                            ) : (
                              <span className="text-muted">
                                <span aria-hidden="true">·</span>
                                <span className="sr-only">not asked</span>
                              </span>
                            )}
                          </span>
                        </td>
                      )
                    })}
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted tabular-nums">
                      {done} of {own.length}
                    </td>
                    <td className="px-5 py-2.5">
                      <Button
                        size="small"
                        variant="secondary"
                        aria-label={`Practise ${topic.name}`}
                        disabled={practice.isPending}
                        onClick={() =>
                          practice.mutate({
                            ids: own.slice(0, 10).map((item) => item.id),
                            title: topic.name,
                          })
                        }
                      >
                        Practise
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {topics.length > 12 && (
          <Button variant="secondary" className="mt-4" onClick={() => setIsAll(!isAll)}>
            {isAll ? 'Show fewer topics' : `Show all ${topics.length} topics`}
          </Button>
        )}
      </Section>
      {units.length > 0 && (
        <Section title="Units">
          <Card>
            <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {units.map((unit) => (
                <li key={unit.id}>
                  <Meter
                    label={`Unit ${unit.number}: ${unit.title}`}
                    value={Math.round(100 * unit.share)}
                    note={`${plural(unit.questions, 'question')} in ${unit.papers} of ${plural(papers.length, 'paper')}. The bar shows its share of the marks.`}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      )}
      {(rare.length > 0 || unasked.length > 0) && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {rare.length > 0 && (
            <NameList
              title="Rare, but for many marks"
              names={rare.map((t) => `${t.name} (${plural(t.mostMarks, 'mark')})`)}
            >
              Only one of these papers asked them, so do not skip them completely.
            </NameList>
          )}
          {unasked.length > 0 && (
            <NameList title="Not asked in these papers" names={unasked.map((t) => t.name)}>
              {group.units.length
                ? 'These topics are in your syllabus. A topic that was never asked can still come.'
                : 'These topics are in our question bank. Compare them with your official syllabus.'}
            </NameList>
          )}
        </div>
      )}
    </div>
  )
}

function NameList({
  title,
  names,
  children,
}: {
  title: string
  names: string[]
  children: ReactNode
}) {
  return (
    <Section title={title}>
      <Card>
        <p className="text-muted">{children}</p>
        <ul className="mt-3 grid list-disc gap-1.5 pl-5">
          {names.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </Card>
    </Section>
  )
}

// Pattern ------------------------------------------------------------------------------

function Pattern({ analysis, syllabus }: { analysis: Analysis; syllabus: PaperGroup['syllabus'] }) {
  const { patterns, marks, kinds: found } = analysis
  return (
    <div className="grid min-w-0 gap-9">
      {syllabus?.pattern && (
        <Section title="The official pattern">
          <OfficialPattern pattern={syllabus.pattern} checked={syllabus.checked} />
        </Section>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {marks.length > 0 && (
          <Section title="Questions by marks">
            <Card>
              <RankedBars
                rows={marks.map((row) => ({
                  label: plural(row.marks, 'mark'),
                  value: row.questions,
                }))}
              />
            </Card>
          </Section>
        )}
        <Section title="Questions by kind">
          <Card>
            <RankedBars
              rows={found.map((row) => ({ label: kinds[row.kind], value: row.questions }))}
            />
          </Card>
        </Section>
      </div>
      <Section title="How each paper was built">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {patterns.map(({ paper, sections, changes }) => (
            <Card key={paper.id}>
              <h3 className="text-lg font-bold">{examName(paper)}</h3>
              <p className="text-muted">
                {[
                  paper.full_marks && plural(paper.full_marks, 'mark'),
                  paper.minutes && `${paper.minutes} minutes`,
                ]
                  .filter(Boolean)
                  .join(', ') || 'Full marks and time are not known'}
              </p>
              <ul className="mt-3 grid gap-2.5">
                {sections.map((section) => (
                  <li key={section.name}>
                    <span className="font-semibold text-heading">
                      {section.name || 'Without a section'}:
                    </span>{' '}
                    {plural(section.questions, 'question')}
                    {section.marks &&
                      `, ${section.marks === '1' ? '1 mark' : `${section.marks} marks`} each`}
                    {section.rule && (
                      <span className="block text-sm text-muted">{section.rule}</span>
                    )}
                  </li>
                ))}
              </ul>
              {changes.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="font-semibold text-heading">Different from the paper before</p>
                  <ul className="mt-1 list-disc pl-5">
                    {changes.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}

// Papers -------------------------------------------------------------------------------

function Papers({
  group,
  left,
  onChange,
}: {
  group: PaperGroup
  left: string[]
  onChange: (left: string[]) => void
}) {
  return (
    <Section title="Papers in this report">
      <p className="mb-4 max-w-3xl text-muted">
        Tick the papers that you want to compare.
        {group.syllabus && ` Your batch follows “${group.syllabus.label}”.`} Papers of another
        syllabus are left out at first, because their topics and marks can differ.
      </p>
      <ul className="grid gap-3">
        {group.papers.map((paper) => {
          const isReady = paper.status === 'ready'
          return (
            <li key={paper.id} className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Choice
                className="min-w-60 flex-1"
                checked={isReady && !left.includes(paper.id)}
                disabled={!isReady}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? left.filter((id) => id !== paper.id)
                      : [...left, paper.id],
                  )
                }
              >
                <span className="font-semibold text-heading">{examName(paper)}</span>
                <span className="block text-sm text-muted">
                  {[
                    isReady ? plural(paper.questions, 'question') : 'Not finished yet',
                    paper.same_syllabus === false
                      ? `another syllabus${paper.syllabus ? `: ${paper.syllabus}` : ''}`
                      : paper.same_syllabus
                        ? 'your syllabus'
                        : 'syllabus not known',
                    paper.unsure > 0 && `${paper.unsure} to check`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </Choice>
              {paper.is_own ? (
                <Link to={`/app/papers/${paper.id}`} className="text-link">
                  Open your paper
                </Link>
              ) : (
                <span className="flex flex-wrap items-center gap-3">
                  <StateBadge state={paper.verification} />
                  {paper.source_url && (
                    <a
                      href={paper.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link"
                    >
                      Official paper
                    </a>
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
