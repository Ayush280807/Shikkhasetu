// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  assemble,
  type Found,
  findByRules,
  findTopic,
  partEnd,
  readHeader,
  type Subject,
  toLines,
  topicNames,
} from '../../supabase/functions/_shared/paper'
import { honoursPaper, makautPaper } from '../support/papers'

const subject: Subject = {
  subject: 'Data Structure & Algorithms',
  code: 'PCC-CS301',
  course: 'B.Tech',
  university: 'MAKAUT',
  units: [{ id: 'u1', number: 1, title: 'Trees' }],
  topics: [{ id: 't1', name: 'AVL trees', unit_id: 'u1' }],
  usual: ['Data Structures: Hashing'],
  used: ['avl-trees', 'Radix sort'],
}
const lines = toLines([{ page: 1, content: makautPaper }])
const byRules = assemble(lines, findByRules(lines), subject)
const question = (number: string) => byRules.questions.find((q) => q.number === number)

describe('a paper that is divided by its labels alone', () => {
  it('finds every question with its section, marks and exact wording', () => {
    expect(byRules.questions.map((q) => [q.section, q.number, q.marks, q.kind])).toEqual([
      ['Group A', '1(i)', 1, 'objective'],
      ['Group A', '1(ii)', 1, 'objective'],
      ['Group B', '2', 5, 'program'],
      ['Group B', '3(a)', 5, 'theory'],
      ['Group B', '3(b)', 5, 'theory'],
      ['Group B', '4', 5, 'numerical'],
      ['Group C', '5(a)', 3, 'definition'],
      ['Group C', '5(b)', 8, 'numerical'],
      ['Group C', '5(c)', 4, 'derivation'],
      ['Group C', '6(a)', 5, 'theory'],
      ['Group C', '6(b)', 5, 'theory'],
      ['Group C', '6(c)', 5, 'theory'],
      ['Group C', '7', 15, 'program'],
    ])
    expect(question('1(i)')!.prompt).toBe(
      'The postfix form of A + B * C is\na) ABC*+\nb) AB+C*\nc) A+BC*\nd) ABC+*',
    )
    expect(question('5(b)')!.prompt).toBe(
      'Insert 50, 20, 60, 10, 8, 15 into an empty AVL tree and show every rotation.',
    )
    expect(question('6(b)')).toMatchObject({
      prompt: 'Threaded binary tree',
      context: 'Write short notes on any three of the following : 3 × 5',
    })
    expect(question('7')!.choice).toBe('OR question 6(c)')
    expect(question('4')!.choice).toContain('Answer any three of the following.')
    // The student is asked to check all of them.
    expect(byRules.questions.every((q) => q.is_unsure)).toBe(true)
  })

  it('understands labels in Bengali', () => {
    const bengali = toLines([{ page: 1, content: honoursPaper }])
    const { questions, unused } = assemble(bengali, findByRules(bengali), subject)
    expect(questions.map((q) => [q.number, q.prompt.slice(0, 13)])).toEqual([
      ['১(ক)', 'আধুনিক বাংলা '],
      ['১(খ)', 'জীবনানন্দ দাশ'],
    ])
    expect(questions[0]!.choice).toBe('যে-কোনো তিনটি প্রশ্নের উত্তর দাও।')
    expect(unused).toEqual([])
    expect(readHeader(bengali).full_marks).toBe(65)
  })

  it('reads time and marks, and shows the lines it did not use', () => {
    expect(readHeader(lines)).toEqual({ full_marks: 70, minutes: 180 })
    expect(readHeader(toLines([{ page: 1, content: 'Time: 1½ hours. Total marks - 40' }]))).toEqual(
      {
        full_marks: 40,
        minutes: 90,
      },
    )
    expect(readHeader(toLines([{ page: 1, content: 'Time 45 min' }]))).toEqual({
      full_marks: null,
      minutes: 45,
    })
    expect(byRules.unused).toEqual([])
    const some = findByRules(lines).filter((item) => item.number !== '4')
    expect(assemble(lines, some, subject).unused).toEqual([
      '4. Evaluate the postfix expression 5 3 + 8 2 - * and show the stack.',
    ])
  })
})

describe('line numbers from the AI', () => {
  const entry = (first: number, last: number, more: Partial<Found> = {}): Found => ({
    section: 'Group C',
    number: '',
    choice: '',
    first,
    last,
    stem_first: 0,
    stem_last: 0,
    marks: null,
    kind: 'theory',
    topic: '',
    unit: 0,
    difficulty: 2,
    unsure: false,
    ...more,
  })
  const paper = toLines([
    { page: 1, content: '5. Consider the table.\n| a | b |\n(a) Find a. 5 (b) Find b.' },
    { page: 2, content: 'Use two decimals. [10]\nEnd of paper' },
  ])

  it('become the words of the paper, whatever else the AI says', () => {
    expect(paper.map((line) => line.text)).toEqual([
      '5. Consider the table.',
      '| a | b |',
      '(a) Find a. 5',
      '(b) Find b.',
      'Use two decimals. [10]',
      'End of paper',
    ])
    const { questions, unused } = assemble(
      paper,
      [
        entry(4, 5, { number: '5(b)', marks: 10, stem_first: 1, stem_last: 2, topic: 'avl TREES' }),
        entry(3, 3, { number: '5(a)', marks: 5, stem_first: 1, stem_last: 2, topic: 'New one' }),
        entry(9, 12),
        entry(3, 3),
      ],
      subject,
    )
    expect(questions).toMatchObject([
      {
        number: '5(a)',
        prompt: 'Find a.',
        context: 'Consider the table.\n| a | b |',
        page: 1,
      },
      { number: '5(b)', prompt: 'Find b.\nUse two decimals.', marks: 10, page: 1 },
    ])
    expect(questions[1]).toMatchObject({ topic: 'AVL trees', topic_id: 't1', unit_id: 'u1' })
    expect(questions[0]).toMatchObject({ topic: 'New one', topic_id: null, unit_id: null })
    expect(unused).toEqual(['End of paper'])
  })

  it('do not repeat a question whose parts are listed as well', () => {
    const { questions } = assemble(
      paper,
      [
        entry(1, 5, { number: '5' }),
        entry(3, 3, { number: '5(a)', stem_first: 1, stem_last: 2 }),
        entry(4, 5, { number: '5(b)', stem_first: 1, stem_last: 2 }),
      ],
      subject,
    )
    expect(questions.map((q) => q.number)).toEqual(['5(a)', '5(b)'])
  })
})

it('gives the same topic the same name', () => {
  expect(topicNames(subject)).toEqual(['AVL trees', 'Radix sort'])
  expect(topicNames({ ...subject, topics: [] })).toEqual(['Hashing', 'avl-trees', 'Radix sort'])
  expect(findTopic(subject, ' radix  SORT ', 1)).toEqual({
    topic: 'Radix sort',
    topic_id: null,
    unit_id: 'u1',
  })
})

it('cuts long papers between two questions', () => {
  const long = toLines([
    {
      page: 1,
      content: Array.from({ length: 30 }, (_, i) => `${i + 1}. ${'word '.repeat(20)}\nmore`).join(
        '\n',
      ),
    },
  ])
  const end = partEnd(long, 0, 600)
  expect(end).toBeGreaterThan(20)
  expect(long[end]!.text).toMatch(/^\d+\. /)
  expect(partEnd(long, end, 100_000)).toBe(long.length)
  // A line that is longer than the whole room is still sent, so the work always moves on.
  expect(partEnd(long, 0, 1)).toBe(1)
})
