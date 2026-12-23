import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from '@/lib/csv'
import { formatAgo, formatBytes } from '@/lib/format'
import { describeAction, describeDetails, logKinds } from './activity'

describe('downloaded tables', () => {
  it('can be read back, whatever a cell contains', () => {
    const rows = [
      ['Time', 'What'],
      ['1 May', 'Said "yes", then\nleft'],
      ['2 May', 'বাংলা'],
    ]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })

  it('never start a formula in a spreadsheet', () => {
    const names = ['=1+1', '+91', '-5', '@SUM(A1)', '\tx']
    for (const name of names) expect(parseCsv(toCsv([[name]]))[0]![0]).toBe(`'${name}`)
    // A real number stays a number.
    expect(toCsv([[-5]])).toBe('-5')
  })
})

describe('the activity log', () => {
  it('describes what people did in plain words', () => {
    expect(describeAction('user.suspended')).toBe('Suspended an account')
    expect(describeAction('subjects.insert')).toBe('Added a subject')
    expect(describeAction('something.new_kind')).toBe('something new kind')
    expect(describeDetails({ role: 'teacher', per_day: 5 })).toBe('role: teacher, per day: 5')
  })

  it('puts every record in one filter only', () => {
    const all = Object.values(logKinds).flat()
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('times and sizes', () => {
  const now = Date.parse('2026-12-23T12:00:00Z')
  const ago = (seconds: number) => formatAgo(new Date(now - seconds * 1000).toISOString(), now)

  it('say how long ago something was, and the date once it is old', () => {
    expect(ago(10)).toBe('just now')
    expect(ago(300)).toBe('5 minutes ago')
    expect(ago(7200)).toBe('2 hours ago')
    expect(ago(86_400)).toBe('yesterday')
    expect(ago(60 * 86_400)).toMatch(/2026/)
  })

  it('show sizes in KB and MB', () => {
    expect(formatBytes(500)).toBe('1 KB')
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB')
  })
})
