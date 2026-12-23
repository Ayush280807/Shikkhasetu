// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { analyse, answersWanted, mockPaper } from './analyse'
import type { PaperGroup, PastPaper, PastQuestion } from './papers'

const paper = (id: string, year: number, more: Partial<PastPaper> = {}): PastPaper => ({
  id,
  is_own: true,
  course: 'B.Tech',
  term: 3,
  exam_year: year,
  exam_session: 'Winter',
  full_marks: 70,
  minutes: 180,
  status: 'ready',
  is_sorted: true,
  verification: 'unverified',
  source_url: null,
  syllabus: 'AICTE 2020-21',
  same_syllabus: true,
  questions: 0,
  unsure: 0,
  ...more,
})
let count = 0
const ask = (
  paperId: string,
  prompt: string,
  topic = 'Stacks',
  more: Partial<PastQuestion> = {},
): PastQuestion => ({
  id: `q${++count}`,
  paper_id: paperId,
  position: count,
  page: 1,
  section: 'Group B',
  number: String(count),
  choice: '',
  context: '',
  prompt,
  marks: 5,
  kind: 'theory',
  topic,
  unit_id: 'u1',
  difficulty: 2,
  is_unsure: false,
  ...more,
})
const group = (papers: PastPaper[], more: Partial<PaperGroup> = {}): PaperGroup => ({
  university: { id: 'm', name: 'MAKAUT', short_name: 'MAKAUT' },
  subject: { id: 's', name: 'Data Structures', code: 'PCC-CS301', term: 3 },
  syllabus: { label: 'AICTE 2020-21', pattern: null, checked: true },
  units: [
    { id: 'u1', number: 1, title: 'Linear structures', topics: ['Stacks', 'Queues', 'Lists'] },
    { id: 'u2', number: 2, title: 'Trees', topics: ['AVL trees'] },
  ],
  usual_topics: [],
  papers,
  ...more,
})
const run = (papers: PastPaper[], questions: PastQuestion[], more?: Partial<PaperGroup>) =>
  analyse(
    group(papers, more),
    papers.map((p) => p.id),
    questions,
  )
const years = [2021, 2022, 2023, 2024, 2025]
const five = years.map((year) => paper(`p${year}`, year))

describe('repeated questions', () => {
  it('counts the same question apart from a similar one', () => {
    const { items } = run(five, [
      ask('p2021', 'Explain the working of a circular queue with a neat diagram.', 'Queues'),
      ask('p2023', 'Explain the working of a circular queue with neat diagram', 'Queues'),
      ask('p2025', '(a) Explain the working of a Circular Queue with a neat diagram!', 'Queues'),
      ask('p2024', 'Compare a linear queue and a circular queue.', 'Queues'),
      ask('p2022', 'What is an AVL tree?', 'AVL trees'),
    ])
    expect(items).toHaveLength(3)
    expect(items[0]).toMatchObject({ label: 'frequent', evidence: 'strong', topic: 'Queues' })
    expect(items[0]!.places.map((p) => p.paper.exam_year)).toEqual([2025, 2023, 2021])
    expect(items[0]!.similar.map((p) => p.paper.exam_year)).toEqual([2024])
    expect(items[0]!.reason).toBe(
      'Asked in 3 of 5 papers: Winter 2025, Winter 2023, Winter 2021. A similar question was asked in Winter 2024. 4 of 5 papers had a question on Queues.',
    )
    expect(items.at(-1)).toMatchObject({
      label: 'worth',
      evidence: 'limited',
      reason: 'Asked in Winter 2022.',
    })
  })

  it('sees that other numbers or another object make another question', () => {
    const { items } = run(five, [
      ask('p2021', 'Convert the number 45 to binary.', 'Numbers', { kind: 'numerical' }),
      ask('p2022', 'Convert the number 87 to binary.', 'Numbers', { kind: 'numerical' }),
      ask('p2023', 'Define a stack.'),
      ask('p2024', 'Define a queue.'),
    ])
    expect(items).toHaveLength(4)
    expect(items.every((item) => item.places.length === 1)).toBe(true)
    expect(items.find((item) => item.question.prompt.includes('45'))!.similar).toHaveLength(1)
    expect(items.find((item) => item.question.prompt.includes('stack'))!.similar).toEqual([])
  })

  it('works for questions in Bengali and Hindi', () => {
    const { items } = run(five, [
      ask('p2021', 'আধুনিক বাংলা কবিতার বৈশিষ্ট্য আলোচনা করো।', ''),
      ask('p2022', 'আধুনিক বাংলা কবিতার বৈশিষ্ট্য আলোচনা করো', ''),
      ask('p2023', 'भारतीय संविधान की विशेषताएँ लिखिए।', ''),
    ])
    expect(items.map((item) => item.places.length)).toEqual([2, 1])
  })

  it('never calls one or two papers a pattern', () => {
    const same = 'State and prove the master theorem.'
    const { items, topics, warnings } = run(five.slice(0, 2), [
      ask('p2021', same),
      ask('p2022', same),
    ])
    expect(items[0]).toMatchObject({ label: 'strong', evidence: 'limited' })
    expect(topics[0]).toMatchObject({ evidence: 'limited', label: 'worth' })
    expect(warnings[0]).toContain('not a pattern')
  })

  it('counts an examination once when it was added twice', () => {
    const questions = [
      'Define a stack.',
      'Explain a queue.',
      'Prove the theorem of Euler.',
    ].flatMap((prompt) => [ask('mine', prompt), ask('shared', prompt)])
    const papers = [paper('mine', 2024), paper('shared', 2024, { is_own: false })]
    const {
      papers: counted,
      doubles,
      items,
      warnings,
    } = run(papers, [...questions, ask('mine', 'Only my copy has this one.')])
    expect(counted.map((p) => p.id)).toEqual(['shared'])
    expect(doubles).toMatchObject([{ paper: { id: 'mine' }, same: { id: 'shared' } }])
    expect(items.every((item) => item.places.length === 1)).toBe(true)
    expect(warnings.join()).toContain('added twice, by you and as a shared paper')
    // Two examinations of one year that share a single question are different.
    const other = [paper('a', 2024), paper('b', 2024, { exam_session: 'Summer' })]
    expect(
      run(other, [
        ask('a', 'Define a stack.'),
        ask('a', 'Explain hashing.'),
        ask('b', 'Define a stack.'),
        ask('b', 'Explain graphs.'),
      ]).doubles,
    ).toEqual([])
  })
})

describe('topics and units', () => {
  const questions = [
    ...years.map((year) => ask(`p${year}`, `Trace example ${year} of a stack.`)),
    ask('p2021', 'Reverse a list.', 'Lists'),
    ask('p2022', 'Merge two lists.', 'Lists'),
    ask('p2023', 'Derive the height of an AVL tree.', 'AVL trees', { marks: 15, unit_id: 'u2' }),
  ]
  const result = run(five, questions)

  it('ranks topics by papers and marks, and shows what was never asked', () => {
    expect(result.topics.map((t) => [t.name, t.papers.length, t.label, t.evidence])).toEqual([
      ['Stacks', 5, 'priority', 'strong'],
      ['Lists', 2, 'historic', 'medium'],
      ['AVL trees', 1, 'worth', 'limited'],
    ])
    expect(result.unasked).toEqual([{ name: 'Queues', unit: 'u1' }])
    expect(result.rare.map((t) => t.name)).toEqual(['AVL trees'])
    const total = result.topics.reduce((sum, topic) => sum + topic.share, 0)
    expect(total).toBeCloseTo(1)
    expect(result.units.map((u) => [u.number, u.papers, u.questions])).toEqual([
      [1, 5, 7],
      [2, 1, 1],
    ])
    expect(result.units[1]!.share).toBeCloseTo(0.75 / 5)
    expect(result.marks).toEqual([
      { marks: 5, questions: 7 },
      { marks: 15, questions: 1 },
    ])
  })

  it('says nothing about missing topics while some questions have none', () => {
    const some = run(five, [...questions, ask('p2021', 'Something else.', '')])
    expect(some.unasked).toEqual([])
    expect(some.warnings.join()).toContain('1 question has no topic yet')
  })

  it('warns about old papers, other syllabi and unclear text', () => {
    const { warnings } = run(
      [
        paper('new', 2025),
        paper('old', 2015),
        paper('other', 2024, { same_syllabus: false }),
        paper('open', 2023, { same_syllabus: null }),
      ],
      [ask('new', 'Define a stack.', 'Stacks', { is_unsure: true }), ask('old', 'What?')],
      { syllabus: { label: 'New', pattern: null, checked: false } },
    )
    for (const text of [
      'Winter 2015: more than six years older',
      'Winter 2024: written by a batch with another syllabus',
      'Winter 2023: we do not know whether this paper follows your syllabus',
      '1 question should be checked against the original paper',
      'has not been checked by an administrator',
    ])
      expect(
        warnings.some((w) => w.includes(text)),
        text,
      ).toBe(true)
  })

  it('leaves out papers that were not chosen or are not ready', () => {
    const { papers, items } = analyse(
      group([...five, paper('wait', 2020, { status: 'reading' })]),
      ['p2021', 'wait'],
      questions,
    )
    expect(papers.map((p) => p.id)).toEqual(['p2021'])
    expect(items).toHaveLength(2)
    expect(run([], []).items).toEqual([])
  })
})

/** One paper in the usual form: ten questions for 1 mark, three for 5 and two for 15 in parts. */
const whole = (id: string) => [
  ...Array.from({ length: 10 }, (_, i) =>
    ask(id, `Choose the right word ${id} ${i}`, `T${i}`, {
      section: 'Group A',
      number: `1(${i})`,
      marks: 1,
      kind: 'objective',
      choice: '10 × 1 = 10',
    }),
  ),
  ...Array.from({ length: 5 }, (_, i) =>
    ask(id, `Explain idea ${id} ${i}`, `T${i}`, {
      number: String(i + 2),
      choice: 'Answer any three questions. 3 × 5 = 15',
    }),
  ),
  ...[7, 8].flatMap((n) =>
    ['a', 'b'].map((part) =>
      ask(id, `Long answer ${id} ${n}${part}`, `T${n}`, {
        section: 'Group C',
        number: `${n}(${part})`,
        marks: part === 'a' ? 5 : 10,
        choice: 'Answer any one',
      }),
    ),
  ),
]

describe('patterns and mock papers', () => {
  it('counts the parts of a question together, and shows changes', () => {
    const { patterns } = run(
      [paper('a', 2023, { full_marks: 80 }), paper('b', 2024)],
      [...whole('a'), ...whole('b').slice(0, -2)],
    )
    expect(patterns[1]!.sections).toEqual([
      { name: 'Group A', questions: 10, marks: '1', rule: '10 × 1 = 10' },
      { name: 'Group B', questions: 5, marks: '5', rule: 'Answer any three questions. 3 × 5 = 15' },
      { name: 'Group C', questions: 2, marks: '15', rule: 'Answer any one' },
    ])
    expect(patterns[0]!.changes).toEqual([
      'Full marks: 70 instead of 80',
      'Group C: 1 questions instead of 2',
    ])
  })

  it('reads how many answers a section wants', () => {
    expect(answersWanted('Answer any three of the following')).toBe(3)
    expect(answersWanted('Answer any 5 questions')).toBe(5)
    expect(answersWanted('3 x 15 = 45')).toBe(3)
    expect(answersWanted('Answer all')).toBeNull()
  })

  it('makes a mock paper with the structure of the newest paper', () => {
    const analysis = run([paper('a', 2023), paper('b', 2024)], [...whole('a'), ...whole('b')])
    for (let seed = 0; seed < 5; seed++) {
      let n = seed
      const mock = mockPaper(analysis, null, () => ((n = (n * 7 + 3) % 101) + 1) / 102)!
      expect(mock).toMatchObject({ minutes: 180, marks: 40, missing: [] })
      expect(mock.basis).toBe('the structure of the paper of Winter 2024')
      const long = mock.questions.filter((q) => q.section === 'Group C')
      // Both parts of one question stay together, in their order.
      expect(long.map((q) => q.number.at(-2))).toEqual(['a', 'b'])
      expect(new Set(long.map((q) => q.paper_id)).size).toBe(1)
      expect(new Set(mock.questions.map((q) => q.id)).size).toBe(mock.questions.length)
    }
  })

  it('follows an official pattern, and says what is missing', () => {
    const analysis = run([paper('a', 2023)], whole('a'))
    const mock = mockPaper(analysis, {
      marks: 65,
      minutes: 120,
      source_url: 'https://example.org/regulation.pdf',
      groups: [
        { name: 'Part I', marks: 5, ask: 6, answer: 4 },
        { name: 'Part II', marks: 15, ask: 5, answer: 3 },
      ],
    })!
    expect(mock).toMatchObject({
      minutes: 120,
      marks: 50,
      basis: 'the examination pattern of your syllabus',
      missing: ['Part II: only 2 of 3 questions with 15 marks could be found.'],
    })
    expect(mockPaper(run([], []), null)).toBeNull()
  })
})

it('stays fast with many papers', () => {
  const words = Array.from({ length: 400 }, (_, i) => `idea${i.toString(36)}x`)
  const papers = Array.from({ length: 30 }, (_, i) => paper(`p${i}`, 1990 + i))
  const questions = papers.flatMap((p, i) =>
    Array.from({ length: 40 }, (_, j) =>
      ask(
        p.id,
        Array.from({ length: 12 }, (_, k) => words[(i * 31 + j * 17 + k * k * 7) % 400]).join(' '),
        `Topic ${j % 25}`,
      ),
    ),
  )
  const start = performance.now()
  expect(run(papers, questions).items.length).toBeGreaterThan(100)
  expect(performance.now() - start).toBeLessThan(5000)
})
