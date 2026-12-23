import { parseCsv } from '@/lib/csv'
import { UserError } from '@/lib/data'

type Kind = { title: string; needed: string[]; more: string[]; hint?: string }
const course = ['university', 'degree', 'branch']

/** What can be imported, in the order in which the files build on each other. */
export const importKinds = {
  universities: {
    title: 'Universities',
    needed: ['name', 'short_name'],
    more: ['slug', 'kind', 'district', 'website', 'directory_code', 'founded', 'notes'],
    hint: 'kind: state, state_open, state_private, central, deemed or national.',
  },
  colleges: {
    title: 'Colleges',
    needed: ['university', 'name'],
    more: [
      'district',
      'kind',
      'management',
      'website',
      'directory_code',
      'founded',
      'exam_authority',
      'notes',
    ],
    hint: 'kind: campus, constituent, affiliated, autonomous, recognised or centre. management: central, state, aided, local, university or private.',
  },
  courses: {
    title: 'Courses',
    needed: ['university', 'degree'],
    more: [
      'branch',
      'short_name',
      'area',
      'level',
      'term_kind',
      'semesters',
      'regulator',
      'code',
      'notes',
    ],
    hint: 'level: certificate, diploma, undergraduate, integrated, postgraduate or doctoral. term_kind: semester or year.',
  },
  college_courses: {
    title: 'Which college offers which course',
    needed: ['university', 'college', 'degree'],
    more: ['branch'],
    hint: 'college: its name, or its code in the national directory.',
  },
  syllabi: {
    title: 'Syllabus versions',
    needed: [...course, 'label', 'from_year'],
    more: ['to_year', 'regulation', 'official_code', 'published_on', 'source_status', 'notes'],
    hint: 'from_year and to_year are the first and the last batch. Leave to_year empty while the syllabus is in use.',
  },
  papers: {
    title: 'Papers of a syllabus',
    needed: [...course, 'syllabus', 'semester', 'code', 'name'],
    more: ['elective_group', 'credits', 'notes'],
    hint: 'syllabus: the label of the syllabus version.',
  },
  units: {
    title: 'Units of a paper',
    needed: [...course, 'syllabus', 'paper', 'number', 'title'],
    more: ['content', 'hours'],
    hint: 'paper: the code of the paper.',
  },
  topics: {
    title: 'Topics of a unit',
    needed: [...course, 'syllabus', 'paper', 'unit', 'name', 'position'],
    more: [],
    hint: 'unit: its number.',
  },
  rules: {
    title: 'Rules for a change of syllabus',
    needed: [...course, 'from_syllabus', 'kind', 'from_year', 'to_year', 'rule'],
    more: ['to_syllabus', 'from_semester', 'published_on'],
    hint: 'kind: move, backlog or bridge. from_year and to_year are batches.',
  },
} satisfies Record<string, Kind>
export type ImportKind = keyof typeof importKinds
export const MOST_LINES = 2000
/** Columns that an export adds for the reader. What an import brings in is always checked anew. */
export const onlyToRead = ['verification', 'source_url']

/** Reads a CSV or JSON file into records, and says what is wrong with a file that does not fit. */
export function readRecords(kind: ImportKind, text: string): Record<string, string>[] {
  const { needed, more }: Kind = importKinds[kind]
  const input = text.replace(/^\uFEFF/, '').trim()
  let records: Record<string, string>[]
  if (/^[[{]/.test(input)) {
    let data: unknown
    try {
      data = JSON.parse(input)
    } catch {
      throw new UserError('This is not valid JSON.')
    }
    if (!Array.isArray(data) || data.some((item) => typeof item !== 'object' || !item))
      throw new UserError('A JSON file must be a list of records: [{ … }, { … }].')
    records = data.map((item: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(item)
          .filter(([, value]) => value !== null && value !== '')
          .map(([key, value]) => {
            if (typeof value === 'object')
              throw new UserError(`“${key}” must be a text or a number.`)
            return [key.trim().toLowerCase(), String(value).trim()]
          }),
      ),
    )
  } else {
    const [header = [], ...rows] = parseCsv(input)
    const names = header.map((name) => name.trim().toLowerCase())
    records = rows.map((row) =>
      Object.fromEntries(
        names
          .map((name, i) => [name, (row[i] ?? '').trim()] as const)
          .filter(([name, value]) => name && value),
      ),
    )
    const missing = needed.filter((name) => name !== 'branch' && !names.includes(name))
    if (missing.length)
      throw new UserError(`The first line must name the columns. Missing: ${missing.join(', ')}.`)
  }
  for (const record of records) for (const name of onlyToRead) delete record[name]
  const known = new Set([...needed, ...more])
  const unknown = [...new Set(records.flatMap((r) => Object.keys(r)))].filter((n) => !known.has(n))
  if (unknown.length)
    throw new UserError(
      `These columns are not known: ${unknown.slice(0, 8).join(', ')}. Use the names from the template.`,
    )
  if (!records.length) throw new UserError('This file has no records.')
  if (records.length > MOST_LINES)
    throw new UserError(
      `This file has ${records.length} records. Split it into files of at most ${MOST_LINES}.`,
    )
  return records
}
