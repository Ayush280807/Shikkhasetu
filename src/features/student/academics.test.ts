import { expect, it } from 'vitest'
import { academicYear, type Stream, usualVersion } from './academics'

it('starts the academic year in July', () => {
  expect(academicYear(new Date(2027, 0, 1))).toBe(2026)
  expect(academicYear(new Date(2027, 5, 30))).toBe(2026)
  expect(academicYear(new Date(2027, 6, 1))).toBe(2027)
})

it('shows the syllabus of second-year students first', () => {
  const now = academicYear()
  const version = (id: string, from_year: number, to_year: number | null) => ({
    id,
    from_year,
    to_year,
  })
  const stream = (...versions: object[]) => ({ versions }) as unknown as Stream
  const old = version('old', 2018, now - 1)
  expect(usualVersion(stream(old, version('new', now, null)))?.id).toBe('old')
  expect(
    usualVersion(stream(version('older', 2018, now - 2), version('new', now - 1, null)))?.id,
  ).toBe('new')
  // A stream that starts this year has no second-year students yet.
  expect(usualVersion(stream(version('first', now, null)))?.id).toBe('first')
})
