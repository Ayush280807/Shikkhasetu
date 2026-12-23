import { expect, it } from 'vitest'
import { asList, inParts, paperPath } from './exam'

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
})
