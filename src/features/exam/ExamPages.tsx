import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, Printer, Star } from 'lucide-react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextField } from '@/components/ui/fields'
import { breadcrumbs } from '@/components/Head'
import { Card, List, Meter, Page, RowLink, Section } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useAuth } from '@/features/auth/auth'
import {
  admissionYears,
  type Stream,
  type Subject,
  useEnrolment,
  useMySubjects,
  useStreams,
  useVersionSubjects,
  usualVersion,
} from '@/features/student/academics'
import { ReportButton } from '@/features/student/ReportButton'
import { ReadAloud } from '@/features/voice/ReadAloud'
import { browserStore } from '@/lib/browserStore'
import { backend, load } from '@/lib/data'
import { type Language, plural } from '@/lib/format'
import { useLanguages } from '@/lib/platform'
import { openDb } from '@/lib/openDb'
import {
  asList,
  examGroups,
  type ExamQuestion,
  inParts,
  type Marks,
  type Paper,
  paperHead,
  paperPath,
  useExamBase,
  usePaper,
} from './exam'

const link = 'text-link'
const PATTERN = 'https://makautexam.net/aicte_details/Syllabus/CSEAI/AllSem22.pdf'

/** What these questions are, and what they are not. Shown wherever they can be found. */
function AboutTheQuestions() {
  const signedIn = useAuth().status === 'signedIn'
  return (
    <Section title="About these questions">
      <Card className="grid gap-3">
        <p>
          They were written for ShikkhaSetu from the papers in MAKAUT’s published course lists. They
          are <strong>not past papers</strong>, they do not come from the university, and nobody can
          promise that one of them will be in your exam. Use them to find out what you cannot
          explain yet.
        </p>
        <p>
          They follow the pattern printed in{' '}
          <a href={PATTERN} target="_blank" rel="noopener noreferrer" className={link}>
            MAKAUT’s CSE (AI) syllabus of 2022
          </a>
          : 70 marks in 3 hours, with ten 1-mark questions, three of five 5-mark questions and three
          of five 15-mark questions. Some papers differ, so check your own syllabus.
        </p>
        <p>
          “Checked” means that a teacher read the questions and answers. The others can contain
          mistakes.{' '}
          {signedIn
            ? 'Use “Report a problem” under an answer when you find one.'
            : 'Log in to report one.'}
        </p>
      </Card>
    </Section>
  )
}

// All streams ------------------------------------------------------------------

export function StreamsPage() {
  const streams = useStreams()
  const base = useExamBase()
  const [params, setParams] = useSearchParams()
  const term = params.get('find') ?? ''
  const signedIn = useAuth().status === 'signedIn'
  return (
    <Page
      title="Important questions"
      intro="Exam suggestions for every MAKAUT B.Tech stream: 1-mark, 5-mark and 15-mark questions for each paper, with the points a good answer needs."
      head={{
        title: 'Important questions for MAKAUT B.Tech',
        description:
          'Free important questions for every MAKAUT B.Tech stream and semester: 1-mark, 5-mark and 15-mark questions for each paper, with the points of a good answer.',
      }}
    >
      <form
        role="search"
        action={base}
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const find = (new FormData(event.currentTarget).get('find') as string).trim()
          setParams(find ? { find } : {})
        }}
      >
        <TextField
          key={term}
          label="Find a paper"
          name="find"
          type="search"
          className="min-w-56 flex-1 sm:max-w-md"
          defaultValue={term}
          placeholder="Name or code, such as Control System"
          minLength={2}
          maxLength={100}
        />
        <Button type="submit">Search</Button>
      </form>
      {term && <Results term={term} />}
      {signedIn && !term && <MyPapers />}
      <Loaded query={streams}>
        {(list) => {
          const shown = list.filter((stream) => stream.slug && stream.versions.length)
          const inArea = (area: string) => shown.filter((stream) => stream.area === area)
          // The largest group first, because most visitors look for something in it.
          const areas = [...new Set(shown.map((stream) => stream.area))].sort(
            (a, b) => inArea(b).length - inArea(a).length,
          )
          return areas.map((area) => (
            <Section key={area} title={area}>
              <ul className="max-sm:divide-y max-sm:divide-line max-sm:overflow-hidden max-sm:panel sm:grid sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
                {inArea(area).map((stream) => (
                  <li key={stream.id}>
                    <Link
                      to={`${base}/${stream.slug}`}
                      className="block h-full px-5 py-3.5 max-sm:active:bg-raised sm:panel sm:py-4 sm:lift"
                    >
                      <span className="block font-display text-lg font-bold text-heading">
                        {stream.short_name}
                      </span>
                      <span className="text-sm text-muted">{stream.branch}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ))
        }}
      </Loaded>
      <AboutTheQuestions />
    </Page>
  )
}

type Found = {
  name: string
  code: string
  semester: number
  slug: string
  stream: string
  year: number
}
const MOST = 60

function Results({ term }: { term: string }) {
  const base = useExamBase()
  const results = useQuery({
    queryKey: ['paper-search', term],
    queryFn: () => load<Found[]>(openDb().rpc('search_papers', { p_query: term })),
  })
  return (
    <Section title={`Papers matching “${term}”`}>
      <Loaded query={results}>
        {(list) =>
          list.length ? (
            <>
              <List>
                {list.map((paper) => (
                  <li key={`${paper.slug}${paper.year}${paper.code}`}>
                    <RowLink
                      to={`${base}/${paper.slug}/${paper.year}/${encodeURIComponent(paper.code)}`}
                    >
                      <span className="block font-semibold text-heading">{paper.name}</span>
                      <span className="text-sm text-muted">
                        {paper.stream}, semester {paper.semester}, {paper.code}, admitted from{' '}
                        {paper.year}
                      </span>
                    </RowLink>
                  </li>
                ))}
              </List>
              {list.length === MOST && (
                <p className="mt-3 text-muted">
                  These are the first {MOST}. Add another word to narrow the list.
                </p>
              )}
            </>
          ) : (
            <Empty title="No paper matches">
              Try one word of its name, or open your stream below.
            </Empty>
          )
        }
      </Loaded>
    </Section>
  )
}

/** For someone who is signed in: their own papers, the current semester first. */
function MyPapers() {
  const subjects = useMySubjects()
  const streams = useStreams()
  const enrolment = useEnrolment()
  const semester = enrolment.data?.semester
  const rows = (subjects.data ?? [])
    .flatMap((subject) => {
      const path = paperPath(streams.data ?? [], subject)
      return path ? [{ ...subject, path }] : []
    })
    .sort((a, b) => Number(b.semester === semester) - Number(a.semester === semester))
  if (!rows.length) return null
  return (
    <Section title="Your papers">
      <PaperList papers={rows} />
    </Section>
  )
}

function PaperList({
  papers,
}: {
  papers: (Pick<Subject, 'id' | 'name' | 'code' | 'semester'> & { path: string })[]
}) {
  const base = useExamBase()
  const mixed = papers.some((paper) => paper.semester !== papers[0]!.semester)
  return (
    <List>
      {papers.map((paper) => (
        <li key={paper.id}>
          <RowLink to={`${base}/${paper.path}`}>
            <span className="block font-semibold text-heading">{paper.name}</span>
            <span className="text-sm text-muted">
              {paper.code}
              {mixed && `, semester ${paper.semester}`}
            </span>
          </RowLink>
        </li>
      ))}
    </List>
  )
}

// One stream -------------------------------------------------------------------

function NotFound({ children }: { children: ReactNode }) {
  const base = useExamBase()
  return (
    <Page title="Not found" head={{ hidden: true }}>
      <Notice tone="warning">{children}</Notice>
      <ButtonLink to={base} className="justify-self-start">
        See all streams
      </ButtonLink>
    </Page>
  )
}

export function StreamPage() {
  const { stream: slug } = useParams()
  const streams = useStreams()
  if (!streams.data)
    return (
      <Page title="Important questions">
        <Loaded query={streams}>{() => null}</Loaded>
      </Page>
    )
  const stream = streams.data.find((s) => s.slug === slug && s.versions.length)
  return stream ? <OneStream stream={stream} /> : <NotFound>There is no such stream.</NotFound>
}

function OneStream({ stream }: { stream: Stream }) {
  const base = useExamBase()
  const [params, setParams] = useSearchParams()
  const version =
    stream.versions.find((v) => String(v.from_year) === params.get('admitted')) ??
    usualVersion(stream)!
  const papers = useVersionSubjects(version.id)
  return (
    <Page
      title={`${stream.short_name}: important questions`}
      back={{ to: base, label: 'All streams' }}
      intro={`${stream.degree} in ${stream.branch}`}
      head={{
        title: `${stream.short_name} important questions for MAKAUT B.Tech`,
        description: `Important questions for ${stream.degree} in ${stream.branch} at MAKAUT, semester by semester: 1, 5 and 15 marks, with the points a good answer needs.`,
        facts: breadcrumbs([
          { name: 'Important questions', path: '/important-questions' },
          { name: stream.short_name, path: `/important-questions/${stream.slug}` },
        ]),
      }}
    >
      {stream.versions.length > 1 && (
        <Select
          label="When were you admitted?"
          className="max-w-xs"
          value={String(version.from_year)}
          onChange={(event) => setParams({ admitted: event.target.value }, { replace: true })}
          options={stream.versions.map((v) => [String(v.from_year), admissionYears(v)])}
        />
      )}
      <Loaded query={papers}>
        {(list) => {
          const semesters = [...new Set(list.map((paper) => paper.semester))]
          const semester = semesters.includes(Number(params.get('semester')))
            ? Number(params.get('semester'))
            : semesters[0]
          const here = list
            .filter((paper) => paper.semester === semester)
            .map((paper) => ({ ...paper, path: paperPath([stream], paper)! }))
          const groups = [...new Set(here.map((paper) => paper.elective_group))].filter(Boolean)
          return (
            <>
              <nav aria-label="Semesters">
                <ul className="flex flex-wrap gap-2">
                  {semesters.map((n) => (
                    <li key={n}>
                      <Link
                        to={{
                          search: String(
                            new URLSearchParams({
                              admitted: String(version.from_year),
                              semester: String(n),
                            }),
                          ),
                        }}
                        replace
                        preventScrollReset
                        aria-current={n === semester ? 'page' : undefined}
                        className={`inline-flex min-h-11 items-center rounded-lg border px-4 font-semibold text-heading transition-colors ${n === semester ? 'border-accent bg-accent-soft' : 'border-edge/70 bg-surface hover:border-accent hover:bg-raised'}`}
                      >
                        Semester {n}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <Section title={`Semester ${semester}`}>
                <PaperList papers={here.filter((paper) => !paper.elective_group)} />
                {groups.map((group) => (
                  <div key={group} className="mt-6">
                    <h3 className="mb-2 font-semibold text-heading">Elective: one of these</h3>
                    <PaperList papers={here.filter((paper) => paper.elective_group === group)} />
                  </div>
                ))}
              </Section>
            </>
          )
        }}
      </Loaded>
      <p className="text-muted">
        Paper list: {version.label}, from the{' '}
        <a href={version.source_url} target="_blank" rel="noopener noreferrer" className={link}>
          official course structure
        </a>
        .{' '}
        {version.verification === 'verified'
          ? 'An administrator compared it with the original.'
          : 'It has not been compared with the original by an administrator yet.'}{' '}
        {version.notes}
      </p>
      <AboutTheQuestions />
    </Page>
  )
}

// One paper --------------------------------------------------------------------

export function PaperPage() {
  const { stream = '', year = '', code = '' } = useParams()
  const paper = usePaper(stream, year, code)
  if (!paper.data && paper.data !== null)
    return (
      <Page title="Important questions">
        <Loaded query={paper}>{() => null}</Loaded>
      </Page>
    )
  if (!paper.data) return <NotFound>There is no such paper.</NotFound>
  return <OnePaper key={paper.data.id} paper={paper.data} back={`${stream}?admitted=${year}`} />
}

function readMarks(saved: string | null): string[] {
  try {
    const marks: unknown = JSON.parse(saved ?? '[]')
    return Array.isArray(marks) ? marks.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

const neverChanges = () => () => {}
/** Which questions of a paper someone has ticked off. Only this browser knows. */
function useRevised(paper: string) {
  const name = `revised-${paper}`
  // Finished HTML cannot know the marks, so they appear as soon as React has taken over.
  const saved = useSyncExternalStore(
    neverChanges,
    () => browserStore.get(name),
    () => null,
  )
  const [changed, setChanged] = useState<string[] | null>(null)
  const revised = changed ?? readMarks(saved)
  function toggle(question: string) {
    const next = revised.includes(question)
      ? revised.filter((id) => id !== question)
      : [...revised, question]
    setChanged(next)
    browserStore.set(name, JSON.stringify(next))
  }
  return [revised, toggle] as const
}

function OnePaper({ paper, back }: { paper: Paper; back: string }) {
  const base = useExamBase()
  const { pathname } = useLocation()
  const [marks, setMarks] = useState('')
  const [coreOnly, setCoreOnly] = useState(false)
  const [answers, setAnswers] = useState(false)
  const [revised, toggle] = useRevised(paper.id)
  const [hideRevised, setHideRevised] = useState(false)
  const done = paper.questions.filter((q) => revised.includes(q.id)).length
  const checked = paper.sets.length > 0 && paper.sets.every((set) => set.checked)
  const shown = paper.questions.filter(
    (q) =>
      (!marks || q.marks === Number(marks)) &&
      (!coreOnly || q.is_core) &&
      (!hideRevised || !revised.includes(q.id)),
  )
  return (
    <Page
      title={paper.name}
      back={{
        to: `${base}/${back}&semester=${paper.semester}`,
        label: `${paper.stream}, semester ${paper.semester}`,
      }}
      intro={paper.code}
      head={paperHead(paper, pathname.replace(/^\/app/, ''))}
      actions={
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer aria-hidden="true" className="size-5" />
          Print
        </Button>
      }
    >
      <Notice tone={checked ? 'info' : 'warning'}>
        {checked
          ? 'A teacher checked these questions. '
          : 'No teacher has checked these questions yet, so an answer can be wrong. '}
        They were written for practice. They are not past papers or a prediction of your exam.
      </Notice>
      <div className="grid gap-3 print:hidden sm:grid-cols-3">
        <div className="mb-2 sm:col-span-3">
          <Meter
            label={`${done} of ${paper.questions.length} revised`}
            value={Math.round((100 * done) / Math.max(paper.questions.length, 1))}
            note="Kept in this browser only."
          />
        </div>
        <Select
          label="Show"
          className="sm:col-span-3 sm:max-w-xs"
          value={marks}
          onChange={(event) => setMarks(event.target.value)}
          options={[
            ['', `All ${paper.questions.length} questions`],
            ...([1, 5, 15] as const).map((n) => [String(n), `${plural(n, 'mark')} each`] as const),
          ]}
        />
        <Choice checked={coreOnly} onChange={(event) => setCoreOnly(event.target.checked)}>
          Only what to revise first
        </Choice>
        <Choice checked={answers} onChange={(event) => setAnswers(event.target.checked)}>
          Show all answers
        </Choice>
        <Choice checked={hideRevised} onChange={(event) => setHideRevised(event.target.checked)}>
          Hide what I have revised
        </Choice>
      </div>
      {!shown.length && (
        <Empty title="Nothing left to show">Change the choices above to see more questions.</Empty>
      )}
      {([1, 5, 15] as const).map((n) => (
        <Group
          key={n}
          marks={n}
          questions={shown.filter((q) => q.marks === n)}
          paper={paper}
          open={answers}
          revised={revised}
          onRevised={toggle}
        />
      ))}
      <AboutTheQuestions />
    </Page>
  )
}

function Group({
  marks,
  questions,
  paper,
  open,
  revised,
  onRevised,
}: {
  marks: Marks
  questions: ExamQuestion[]
  paper: Paper
  open: boolean
  revised: string[]
  onRevised: (question: string) => void
}) {
  if (!questions.length) return null
  return (
    <Section title={examGroups[marks].title}>
      <p className="-mt-2 mb-4 text-muted">{examGroups[marks].usual}</p>
      <ol className="grid grid-cols-1 gap-4">
        {questions.map((question, i) => (
          <li key={question.id} className="waits-outside break-inside-avoid">
            <Card>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <span className="font-semibold text-heading">{i + 1}.</span>
                {question.topic}
                {question.is_core && (
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <Star aria-hidden="true" className="size-4 fill-sun-ink text-sun-ink" />
                    Revise first
                  </span>
                )}
                <button
                  type="button"
                  aria-pressed={revised.includes(question.id)}
                  onClick={() => onRevised(question.id)}
                  className="-my-1.5 -mr-2 ml-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 font-semibold text-muted transition-colors hover:text-heading aria-pressed:text-accent print:hidden"
                >
                  <Check aria-hidden="true" className="size-4.5" />
                  {revised.includes(question.id) ? 'Revised' : 'Mark as revised'}
                </button>
              </p>
              <div className="mt-2">
                <RichText>{inParts(question.prompt)}</RichText>
              </div>
              <details open={open} className="group mt-2 soft-open">
                <summary className="flex w-fit list-none items-center gap-1.5 py-2 font-semibold text-accent print:hidden [&::-webkit-details-marker]:hidden">
                  {marks === 1 ? 'Answer' : 'Points to write'}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4.5 transition-transform duration-300 group-open:rotate-180"
                  />
                </summary>
                <RichText>{marks === 1 ? question.answer : asList(question.answer)}</RichText>
                <More question={question} paper={paper} />
              </details>
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  )
}

/** What someone can do with a question after reading its answer. */
function More({ question, paper }: { question: ExamQuestion; paper: Paper }) {
  const { status, me } = useAuth()
  const { pathname } = useLocation()
  const [language, setLanguage] = useState<Language | null>(null)
  const offered = useLanguages()
  const signedIn = status === 'signedIn'
  const ask = `Help me understand this ${question.marks}-mark question: ${question.prompt}`
  const inside = pathname.startsWith('/app/') ? pathname : `/app${pathname}`
  return (
    <div className="mt-3 print:hidden">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link
          to={`/app/tutor?${new URLSearchParams({ subject: paper.id, ask })}`}
          className={`${link} inline-flex min-h-11 items-center`}
        >
          Ask the tutor
        </Link>
        {question.marks > 1 &&
          (signedIn ? (
            !language && (
              <button
                type="button"
                onClick={() =>
                  setLanguage(offered.find(([key]) => key === me?.language)?.[0] ?? 'en')
                }
                className={`${link} min-h-11 cursor-pointer`}
              >
                Full answer
              </button>
            )
          ) : (
            <Link
              to={`/login?next=${encodeURIComponent(inside)}`}
              className={`${link} inline-flex min-h-11 items-center`}
            >
              Log in for a full answer
            </Link>
          ))}
      </div>
      {language && (
        <FullAnswer
          question={question.id}
          language={language}
          offered={offered}
          onLanguage={setLanguage}
        />
      )}
      {signedIn && <ReportButton examQuestionId={question.id} />}
    </div>
  )
}

/** A complete written answer. The first person to ask waits for the AI; later it is saved. */
function FullAnswer({
  question,
  language,
  offered,
  onLanguage,
}: {
  question: string
  language: Language
  offered: [Language, string][]
  onLanguage: (language: Language) => void
}) {
  const answer = useQuery({
    queryKey: ['exam-answer', question, language],
    staleTime: Infinity,
    // Coming back to the page must not start another AI request.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: () =>
      backend<{ answer: string; incomplete: boolean }>('assist', {
        action: 'exam_answer',
        request_id: crypto.randomUUID(),
        question_id: question,
        language,
      }),
  })
  return (
    <div className="mt-3 animate-settle rounded-xl border border-line bg-well p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2">
          <Badge tone="sun">AI-generated</Badge>
          <span className="text-sm text-muted">Nobody has checked it.</span>
        </p>
        <Select
          label="Language"
          className="min-w-36"
          value={language}
          onChange={(event) => onLanguage(event.target.value as Language)}
          options={offered}
        />
      </div>
      {answer.isFetching && !answer.data ? (
        <p role="status" className="animate-pulse text-muted">
          Writing the answer. This can take up to a minute.
        </p>
      ) : (
        <Loaded query={answer}>
          {(data) => (
            <>
              <RichText lang={language}>{data.answer}</RichText>
              <ReadAloud text={data.answer} className="mt-3 -ml-3.5" />
              {data.incomplete && (
                <Notice tone="warning" className="mt-4">
                  The AI stopped before the end of this answer.
                </Notice>
              )}
            </>
          )}
        </Loaded>
      )}
    </div>
  )
}
