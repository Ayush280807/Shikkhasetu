import type { QueryClient } from '@tanstack/react-query'
import {
  type Stream,
  streamsQuery,
  type Subject,
  versionSubjectsQuery,
} from '@/features/student/academics'
import { load } from '@/lib/data'
import { openDb } from '@/lib/openDb'
import type { ExamQuestion, Paper } from './exam'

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
  const [all, subjects, sets, links, questions] = await Promise.all([
    queries.fetchQuery(streamsQuery),
    everything<Subject>(
      'subjects',
      'id, name, code, semester, elective_group, syllabus_version_id',
      'semester',
      'code',
      'id',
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
      elective_group: subject.elective_group,
      stream: stream.short_name,
      programme: `${stream.degree}, ${stream.branch}`,
      version: { label: version.label, source_url: version.source_url },
      sets: own.map(({ id, title, verification }) => ({
        id,
        title,
        checked: verification === 'verified',
      })),
      questions: ([1, 5, 15] as const).flatMap((marks) =>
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
  const homes = new Map<string, string>()
  for (const stream of streams)
    for (const version of stream.versions) {
      const own = subjectsOf.get(version.id) ?? []
      queries.setQueryData(versionSubjectsQuery(version.id).queryKey, own)
      for (const subject of own) {
        const paper = describe(stream, version, subject)
        // Many streams share a paper. The first one is the home of it.
        const same = [paper.code, paper.name, ...paper.sets.map((set) => set.id).sort()].join('|')
        paper.home = homes.get(same) ?? `${stream.slug}/${version.from_year}`
        homes.set(same, paper.home)
        papers.set(`${stream.slug}/${version.from_year}/${encodeURIComponent(paper.code)}`, paper)
      }
    }
  return { streams, papers }
}
