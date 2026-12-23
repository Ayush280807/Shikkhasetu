import { describe, expect, it } from 'vitest'
import { csvColumns, type ImportedQuestion, readQuestionFile, writeQuestionFile } from './csv'

const topics = [
  { id: 't1', name: 'Stacks' },
  { id: 't2', name: 'Queues, and more' },
]
const question = (more: Partial<ImportedQuestion> = {}): ImportedQuestion => ({
  topic_id: 't1',
  kind: 'mcq',
  difficulty: 2,
  prompt: 'Which structure is last in, first out?',
  options: ['Queue', 'Stack'],
  correct_option: 1,
  hint: '',
  model_answer: '',
  explanation: '',
  points: 1,
  ...more,
})

describe('a file with questions', () => {
  it('comes back unchanged after it was written', () => {
    const questions = [
      question(),
      question({
        topic_id: 't2',
        prompt: '=SUM(A1) is a formula in “sheets”. What does\nit do?',
        options: ['-1', '+1', '@x', '0, or "zero"', 'কিছু না', 'All of them'],
        correct_option: 5,
        difficulty: 3,
        points: 2,
      }),
      question({
        topic_id: null,
        kind: 'code',
        prompt: 'Write push and pop.',
        options: [],
        correct_option: null,
        model_answer: 'def push(s, x):\n    s.append(x)',
        explanation: '- both take O(1)',
        hint: 'Think of a pile of plates.',
        points: 10,
      }),
    ]
    const file = writeQuestionFile(questions, topics)
    expect(file.split('\r\n')[0]).toContain('option_f')
    expect(readQuestionFile(file, topics)).toEqual({ questions, problems: [] })
  })

  it('has the columns of the template when four options are enough', () => {
    expect(writeQuestionFile([question()], topics).split('\r\n')[0]).toBe(csvColumns)
  })

  it('never guesses the answer when an option is missing in between', () => {
    const line = (options: string, correct: string) =>
      readQuestionFile(`${csvColumns}\nmcq,,2,Which one is right?,${options},${correct},,,,`, [])
    // Without this rule, “c” would mean the third filled option, which is D here.
    expect(line('A,,C,D', 'c')).toEqual({
      questions: [],
      problems: ['Line 2: fill the options in order, without an empty one in between.'],
    })
    expect(line('A,B,C,', 'c').questions[0]).toMatchObject({ correct_option: 2 })
    expect(line('A,B,,', 'c').problems[0]).toMatch(/correct must be the letter/)
  })

  it('names every line that cannot be used', () => {
    const { questions, problems } = readQuestionFile(
      [
        'type,topic,question,option_a,option_b,correct,answer',
        'mcq,Trees,Which one is a tree?,A,B,a,',
        'essay,,What is a stack?,,,,Text',
        'short,,What is a stack?,,,,',
        'short,stacks,What is a stack?,,,,A pile',
        'short,,WHAT IS A STACK?,,,,A pile',
      ].join('\n'),
      topics,
    )
    expect(questions.map((q) => q.topic_id)).toEqual(['t1'])
    expect(problems.map((problem) => problem.slice(0, 6))).toEqual([
      'Line 2',
      'Line 3',
      'Line 4',
      'Line 6',
    ])
  })
})
