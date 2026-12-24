import { expect, it } from 'vitest'
import { streamName } from '@/features/student/academics'
import { asList, groupsOf, inParts, type Paper, paperHead, paperPath } from './exam'

it('puts each part of a long question on its own line, but never breaks a formula', () => {
  expect(inParts('(a) Define a tree. (b) Show that $f (b) = 2$. (c) Compare.')).toBe(
    '(a) Define a tree.\n\n(b) Show that $f (b) = 2$.\n\n(c) Compare.',
  )
  expect(inParts('Explain point (b) of the law.')).toBe('Explain point (b) of the law.')
})

it('shows answer points as a list', () => {
  expect(asList('first\nsecond')).toBe('- first\n- second')
})

it('finds the address of a paper, and says when a stream has no public pages', () => {
  const version = { id: 'v', from_year: 2020 }
  const stream = (slug: string | null) => [{ slug, versions: [version] }] as never
  const subject = { syllabus_version_id: 'v', code: 'M(CS) 401' }
  expect(paperPath(stream('cse'), subject)).toBe('cse/2020/M(CS)%20401')
  expect(paperPath(stream(null), subject)).toBeNull()
  // A slash would divide the address, and a dot looks like the end of a file name.
  expect(paperPath(stream('wbsu-botany'), { ...subject, code: 'BOT10.1T/P' })).toBe(
    'wbsu-botany/2020/BOT10-1T-P',
  )
})

it('names a course without repeating itself', () => {
  const name = (short_name: string, degree: string, branch: string) =>
    streamName({ short_name, degree, branch })
  expect(name('CSE', 'B.Tech', 'Computer Science')).toBe('CSE: Computer Science')
  expect(name('History', 'B.A. (Honours)', 'History')).toBe('History (B.A. Honours)')
  expect(name('B.Com. Honours', 'B.Com. (Honours)', '')).toBe('B.Com. Honours')
  expect(name('', 'B.Sc.', 'Physics')).toBe('B.Sc. in Physics')
})

it('speaks of 1, 5 and 15 marks only where the examination has them', () => {
  expect(groupsOf({ short_name: 'MAKAUT' })[15].title).toBe('Group C: 15 marks each')
  for (const group of Object.values(groupsOf({ short_name: 'CU' })))
    expect(Object.values(group).join(' ')).not.toMatch(/\d|MAKAUT/)
})

it('tells search engines what is on the page of a paper', () => {
  const paper = {
    name: 'Fundamentals of Philosophy',
    code: 'PHIM-DSCC-1',
    semester: 1,
    stream: 'Philosophy',
    university: {
      name: 'University of Calcutta',
      short_name: 'CU',
      slug: 'university-of-calcutta',
    },
    version: { from_year: 2023 },
    home: 'cu-philosophy/2023',
    units: [{ number: 1, title: 'Ethics', hours: null, topics: ['Duty'] }],
    questions: [{}, {}],
  } as unknown as Paper
  const head = (changes: Partial<Paper>) =>
    paperHead({ ...paper, ...changes }, '/important-questions/cu-philosophy/2023/PHIM-DSCC-1')
  expect(head({})).toMatchObject({
    title:
      'Fundamentals of Philosophy (PHIM-DSCC-1): 2023 syllabus and questions, Philosophy, University of Calcutta',
    description:
      'Fundamentals of Philosophy (PHIM-DSCC-1), semester 1 of Philosophy, University of Calcutta, admission from 2023: 1 unit with topics and 2 questions with answers.',
    hidden: false,
    home: '/important-questions/cu-philosophy/2023/PHIM-DSCC-1',
  })
  expect(head({ questions: [] }).description).toMatch(/: 1 unit with topics\.$/)
  // The document only names this paper, so search engines should not list an empty page.
  expect(head({ questions: [], units: [] }).hidden).toBe(true)
  const makaut = { name: 'M', short_name: 'MAKAUT', slug: 'makaut' }
  expect(head({ university: makaut, units: [] }).title).toBe(
    'Fundamentals of Philosophy (PHIM-DSCC-1): important questions for Philosophy',
  )
})
