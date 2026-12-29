import { Check } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { breadcrumbs } from '@/components/Head'
import { stateMeaning, StateBadge } from '@/components/StateBadge'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { findIn } from '@/components/ui/Finder'
import { Card, List, Page, Pager, RowLink, Section } from '@/components/ui/Page'
import { UniversityNews } from '@/features/news/UniversityNews'
import { formatCount, formatDate, plural } from '@/lib/format'
import {
  type College,
  collegeKinds,
  type Course,
  type Coverage,
  managements,
  stages,
  type University,
  universityHead,
  universityKinds,
  useColleges,
  useCourses,
  useCoverage,
  useUniversities,
} from './universities'

// All universities ---------------------------------------------------------------

export function UniversitiesPage() {
  const universities = useUniversities()
  const coverage = useCoverage()
  const [params, setParams] = useSearchParams()
  const [typed, setTyped] = useState(params.get('find') ?? '')
  const kind = params.get('kind') ?? ''
  return (
    <Page
      title="Universities of West Bengal"
      place="campus"
      intro="Every university in the state that the official registers list, and how much of each one ShikkhaSetu covers today."
      head={{
        description:
          'All universities and colleges of West Bengal with their courses, from official registers, and which syllabi ShikkhaSetu covers for each admission year.',
      }}
    >
      <Loaded query={universities}>
        {(list) => {
          const shown = findIn(
            list.map((u) => ({ ...u, note: `${u.short_name} ${u.district}` })),
            typed,
          ).filter((u) => !kind || u.kind === kind)
          const known = new Map(coverage.data?.map((c) => [c.university_id, c]))
          return (
            <>
              <div className="flex flex-wrap items-end gap-4">
                <TextField
                  label="Find a university"
                  type="search"
                  className="min-w-56 flex-1 sm:max-w-md"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  placeholder="Name, short name or district"
                  maxLength={100}
                />
                <Select
                  label="Kind"
                  className="min-w-56"
                  value={kind}
                  onChange={(event) =>
                    setParams(event.target.value ? { kind: event.target.value } : {}, {
                      replace: true,
                    })
                  }
                  options={[
                    ['', 'All kinds'],
                    ...Object.entries(universityKinds).filter(([key]) =>
                      list.some((u) => u.kind === key),
                    ),
                  ]}
                />
              </div>
              <Section title={plural(shown.length, 'university', 'universities')}>
                {shown.length ? (
                  <List>
                    {shown.map((u) => (
                      <li key={u.id}>
                        <RowLink to={`/universities/${u.slug}`}>
                          <span className="block font-display text-lg font-bold text-heading">
                            {u.name}
                          </span>
                          <span className="block text-sm text-muted">
                            {[universityKinds[u.kind], u.district].filter(Boolean).join(', ')}
                          </span>
                          {known.has(u.id) && (
                            <span className="mt-0.5 block text-sm">
                              {inShort(known.get(u.id)!)}
                            </span>
                          )}
                        </RowLink>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="No university matches">Try one word of its name.</Empty>
                )}
              </Section>
              {coverage.data && <Stages list={list} coverage={coverage.data} />}
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

const inShort = (c: Coverage) =>
  [
    c.colleges > 0 && plural(c.colleges, 'college'),
    c.courses > 0 ? plural(c.courses, 'course') : 'No courses added yet',
    c.courses_with_syllabus > 0 && `${formatCount(c.courses_with_syllabus)} with a syllabus`,
  ]
    .filter(Boolean)
    .join(', ')

/** What the steps mean, with the number of universities that have reached each one. */
function Stages({ list, coverage }: { list: University[]; coverage: Coverage[] }) {
  const meaning = [
    'The university is in an official register.',
    'Two official registers agree on its name and kind.',
    'Its colleges are listed. Many universities have none and teach only on their own campus.',
    'Its courses are listed. Most still wait for a review.',
    'The papers of at least one course are here.',
    'A syllabus was compared with the official document.',
    'Every listed course has a checked syllabus and questions.',
  ]
  const reached = (index: number) => coverage.filter((c) => c.steps[index]).length
  return (
    <Section title="How far ShikkhaSetu covers them">
      <Card className="grid gap-4">
        <ol className="grid gap-3">
          {stages.map((name, index) => (
            <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-6">
              <span className="min-w-0">
                <strong>
                  {index + 1}. {name}.
                </strong>{' '}
                <span className="text-muted">{meaning[index]}</span>
              </span>
              <span className="tabular-nums">
                {reached(index)} of {list.length}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">
          These numbers come from the records themselves. The registers are the list of the{' '}
          <a
            href="https://www.ugc.gov.in/universitydetails/university"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            University Grants Commission
          </a>{' '}
          and the{' '}
          <a
            href="https://dashboard.aishe.gov.in/hedirectory/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            national directory of higher education (AISHE)
          </a>
          . ShikkhaSetu is not connected to either of them.
        </p>
      </Card>
    </Section>
  )
}

// One university -------------------------------------------------------------------

export function UniversityPage() {
  const { slug } = useParams()
  const universities = useUniversities()
  return (
    <Loaded query={universities}>
      {(list) => {
        const university = list.find((u) => u.slug === slug)
        return university ? (
          <Details university={university} />
        ) : (
          <Page
            title="University not found"
            place="campus"
            small
            back={{ to: '/universities', label: 'Universities' }}
          >
            <Empty title="There is no university at this address">
              Look for it in the list of all universities.
            </Empty>
          </Page>
        )
      }}
    </Loaded>
  )
}

function Details({ university: u }: { university: University }) {
  const coverage = useCoverage()
  const colleges = useColleges(u.id)
  const courses = useCourses(u.id)
  const own = coverage.data?.find((c) => c.university_id === u.id)
  return (
    <Page
      place="campus"
      small
      title={u.name}
      back={{ to: '/universities', label: 'Universities' }}
      intro={[universityKinds[u.kind], u.district && `${u.district}, West Bengal`]
        .filter(Boolean)
        .join(', ')}
      head={{
        ...universityHead(u),
        facts: breadcrumbs([
          { name: 'Universities', path: '/universities' },
          { name: u.name, path: `/universities/${u.slug}` },
        ]),
      }}
      actions={
        u.website && (
          <a
            href={u.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-link"
          >
            Official website
          </a>
        )
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title="Coverage">
          <Card>
            <ol className="grid gap-2.5">
              {stages.map((name, index) => {
                const done = own?.steps[index]
                return (
                  <li key={name} className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`grid size-6 shrink-0 place-items-center rounded-full border ${done ? 'border-accent bg-accent text-canvas' : 'border-edge'}`}
                    >
                      {done && <Check className="size-4" />}
                    </span>
                    <span className={done ? 'text-heading' : 'text-muted'}>
                      {name}
                      {!done && <span className="sr-only"> (not yet)</span>}
                      {index === 2 && own?.colleges === 0 && ' (none listed in the directory)'}
                    </span>
                  </li>
                )
              })}
            </ol>
            {own && own.courses_with_syllabus > 0 && (
              <p className="mt-4 text-muted">
                {plural(own.courses_with_syllabus, 'course')} with {plural(own.papers, 'paper')}.{' '}
                {plural(own.question_papers, 'paper')} with important questions.
              </p>
            )}
          </Card>
        </Section>
        <Section title="This record">
          <Card className="grid justify-items-start gap-3">
            <StateBadge state={u.verification} />
            <p>
              {stateMeaning(u.verification)} {u.notes}
            </p>
            {u.source_url && (
              <p className="text-muted">
                Source:{' '}
                <a
                  href={u.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link"
                >
                  {u.source_name || 'Official source'}
                </a>
                {u.source_checked_on && `, checked on ${formatDate(u.source_checked_on)}`}.
              </p>
            )}
          </Card>
        </Section>
      </div>
      <UniversityNews university={u} />
      <Section title="Courses">
        <Loaded query={courses}>{(list) => <Courses list={list} />}</Loaded>
      </Section>
      <Section title="Colleges">
        <Loaded query={colleges}>{(list) => <Colleges list={list} />}</Loaded>
      </Section>
    </Page>
  )
}

function Courses({ list }: { list: Course[] }) {
  if (!list.length)
    return (
      <Empty title="No courses have been added yet">
        You can still register with this university and write the name of your course.
      </Empty>
    )
  const degrees = [...new Set(list.map((c) => c.degree))]
  // Degrees with a syllabus come first, because there is something to open.
  const some = (degree: string) => list.some((c) => c.degree === degree && c.has_syllabus)
  degrees.sort((a, b) => Number(some(b)) - Number(some(a)))
  return (
    <div className="grid gap-4">
      {list.some((c) => !c.has_syllabus) && (
        <Notice>
          Courses without a syllabus are listed as the institutions reported them to the national
          survey of higher education, with the names of that survey. Check the current list with the
          university before you apply for one.
        </Notice>
      )}
      <Card>
        <dl className="grid gap-5">
          {degrees.map((degree) => {
            const inDegree = list.filter((c) => c.degree === degree)
            const branches = inDegree.filter((c) => c.branch)
            // Some degrees have no branches, such as the B.Com.
            const whole = inDegree.find((c) => !c.branch && c.slug && c.has_syllabus)
            const regulator = inDegree.find((c) => c.regulator)?.regulator
            return (
              <div key={degree}>
                <dt className="font-semibold text-heading">
                  {whole ? (
                    <Link to={`/important-questions/${whole.slug}`} className="text-link">
                      {degree}
                    </Link>
                  ) : (
                    degree
                  )}
                  {regulator && (
                    <span className="font-normal text-muted">
                      {' '}
                      (rules also set by the {regulator})
                    </span>
                  )}
                </dt>
                {branches.length > 0 && (
                  <dd className="mt-1 text-muted">
                    {branches.map((c, index) => (
                      <span key={c.id}>
                        {index > 0 && ', '}
                        {c.slug && c.has_syllabus ? (
                          <Link to={`/important-questions/${c.slug}`} className="text-link">
                            {c.branch}
                          </Link>
                        ) : (
                          c.branch
                        )}
                      </span>
                    ))}
                  </dd>
                )}
              </div>
            )
          })}
        </dl>
      </Card>
    </div>
  )
}

const SIZE = 20
function Colleges({ list }: { list: College[] }) {
  const [typed, setTyped] = useState('')
  const [page, setPage] = useState(0)
  if (!list.length)
    return (
      <Empty title="No colleges are listed">
        Some universities teach only on their own campus. If yours is missing, you can still write
        its name when you register.
      </Empty>
    )
  const found = findIn(
    list.map((c) => ({ ...c, note: c.district })),
    typed,
  )
  return (
    <div className="grid gap-4">
      {list.length > SIZE && (
        <TextField
          label={`Find one of ${formatCount(list.length)} colleges`}
          type="search"
          className="sm:max-w-md"
          value={typed}
          maxLength={100}
          placeholder="Name or district"
          onChange={(event) => {
            setTyped(event.target.value)
            setPage(0)
          }}
        />
      )}
      {found.length ? (
        <div>
          <List>
            {found.slice(page * SIZE, (page + 1) * SIZE).map((c) => (
              <li key={c.id} className="px-5 py-3.5">
                <span className="block font-semibold text-heading">
                  {c.website ? (
                    <a
                      href={c.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      {c.name}
                    </a>
                  ) : (
                    c.name
                  )}
                </span>
                <span className="text-sm text-muted">
                  {[c.district, collegeKinds[c.kind], managements[c.management]]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </li>
            ))}
          </List>
          <Pager page={page} size={SIZE} total={found.length} onChange={setPage} />
        </div>
      ) : (
        <Empty title="No college matches">Try one word of its name.</Empty>
      )}
    </div>
  )
}
