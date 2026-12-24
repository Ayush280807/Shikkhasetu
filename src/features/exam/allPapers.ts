import type { QueryClient } from '@tanstack/react-query'
import {
  type ExamPattern,
  isChecked,
  type Stream,
  streamsQuery,
  type Subject,
  versionSubjectsQuery,
} from '@/features/student/academics'
import { load } from '@/lib/data'
import { openDb } from '@/lib/openDb'
import { codeInPath, type ExamQuestion, type Paper, type PaperUnit, questionSizes } from './exam'

type PatternRow = { id: string; exam_pattern: ExamPattern | null }
type UnitRow = Omit<PaperUnit, 'topics'> & {
  subject_id: string
  topics: { name: string; position: number }[]
}
type SetRow = { id: string; title: string; verification: string }
type LinkRow = { subject_id: string; set_id: string }
type QuestionRow = ExamQuestion & { set_id: string }

/** Reads a whole table. The database answers with at most 1000 rows, so it comes in parts. */
async function everything<Row>(table: string, columns: string, ...order: string[]) {
  const rows: Row[] = []
  while (true) {
    let request = openDb()
      .from(table)
      .select(columns)
      .range(rows.length, rows.length + 999)
    for (const column of order) request = request.order(column)
    const part = await load<Row[]>(request)
    rows.push(...part)
    if (part.length < 1000) return rows
  }
}

function group<Row>(rows: Row[], key: (row: Row) => string) {
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const others = groups.get(key(row))
    if (others) others.push(row)
    else groups.set(key(row), [row])
  }
  return groups
}

/**
 * Only for the build, see prerender.tsx: loads every stream and paper with a few large requests.
 * It keeps the lists of the streams in `queries` and returns the streams, and the papers by the
 * end of their address. The database function exam_paper returns one paper in the same form.
 */
export async function loadAllPapers(queries: QueryClient) {
  const [all, patterns, subjects, units, sets, links, questions] = await Promise.all([
    queries.fetchQuery(streamsQuery),
    everything<PatternRow>('syllabus_versions', 'id, exam_pattern', 'id'),
    everything<Subject>(
      'subjects',
      'id, name, code, semester, elective_group, syllabus_version_id',
      'semester',
      'code',
      'id',
    ),
    everything<UnitRow>(
      'units',
      'subject_id, number, title, hours, topics (name, position)',
      'subject_id',
      'number',
    ),
    everything<SetRow>('question_sets', 'id, title, verification', 'id'),
    everything<LinkRow>('subject_question_sets', 'subject_id, set_id', 'subject_id', 'position'),
    everything<QuestionRow>(
      'important_questions',
      'id, set_id, marks, topic, prompt, answer, is_core',
      'set_id',
      'marks',
      'position',
    ),
  ])
  const streams = all.filter((stream) => stream.slug && stream.versions.length)
  const patternOf = new Map(patterns.map((version) => [version.id, version.exam_pattern]))
  const unitsOf = group(units, (unit) => unit.subject_id)
  const setOf = new Map(sets.map((set) => [set.id, set]))
  const questionsOf = group(questions, (question) => question.set_id)
  const linksOf = group(links, (link) => link.subject_id)
  const subjectsOf = group(subjects, (subject) => subject.syllabus_version_id!)

  function describe(stream: Stream, version: Stream['versions'][number], subject: Subject): Paper {
    const own = (linksOf.get(subject.id) ?? []).map((link) => setOf.get(link.set_id)!)
    const all = own.flatMap((set) => questionsOf.get(set.id) ?? [])
    return {
      id: subject.id,
      code: subject.code,
      name: subject.name,
      semester: subject.semester,
      term_kind: stream.term_kind,
      elective_group: subject.elective_group,
      stream: stream.short_name,
      programme: [stream.degree, stream.branch].filter(Boolean).join(', '),
      university: stream.universities,
      version: {
        label: version.label,
        source_url: version.source_url,
        from_year: version.from_year,
        to_year: version.to_year,
        checked: isChecked(version),
        pattern: patternOf.get(version.id) ?? null,
      },
      units: (unitsOf.get(subject.id) ?? []).map(({ number, title, hours, topics }) => ({
        number,
        title,
        hours,
        topics: topics.sort((a, b) => a.position - b.position).map((topic) => topic.name),
      })),
      sets: own.map(({ id, title, verification }) => ({
        id,
        title,
        checked: verification === 'verified',
      })),
      questions: questionSizes.flatMap((marks) =>
        all
          .filter((question) => question.marks === marks)
          .map(({ id, topic, prompt, answer, is_core }) => ({
            id,
            marks,
            topic,
            prompt,
            answer,
            is_core,
          })),
      ),
    }
  }

  const papers = new Map<string, Paper>()
  /** The papers with the same code, name and questions, with their address and units. */
  const alike = new Map<string, { place: string; units: string }[]>()
  for (const stream of streams)
    for (const version of stream.versions) {
      const own = subjectsOf.get(version.id) ?? []
      queries.setQueryData(versionSubjectsQuery(version.id).queryKey, own)
      for (const subject of own) {
        const paper = describe(stream, version, subject)
        // Many streams of a university share a paper. The first one is the home of it. Different
        // units mean a different paper.
        const place = `${stream.slug}/${version.from_year}`
        const ids = paper.sets.map((set) => set.id).sort()
        const same = [stream.university_id, paper.code, paper.name, ...ids].join('|')
        const titles = paper.units.map((unit) => unit.title).join('|')
        const others = alike.get(same) ?? []
        alike.set(same, [...others, { place, units: titles }])
        const first = others.find((o) => o.units === titles || !o.units || !titles)
        paper.home = first?.place ?? place
        papers.set(`${place}/${codeInPath(paper.code)}`, paper)
      }
    }
  return { streams, papers }
}
