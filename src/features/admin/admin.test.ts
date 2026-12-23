import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from '@/lib/csv'
import { formatAgo, formatBytes } from '@/lib/format'
import { describeAction, describeDetails, findActions, logKinds } from './activity'
import { timerState, type Work } from './figures'
import { importKinds, readRecords } from './importFile'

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
    for (const name of names) {
      expect(toCsv([[name]])).toBe(`'${name}`)
      // This website takes the mark away again.
      expect(parseCsv(toCsv([[name]]))).toEqual([[name]])
    }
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

  it('finds entries by the words that people read', () => {
    expect(findActions('gave a role')).toEqual(['role.grant'])
    expect(findActions('added a uni')).toEqual(['universities.insert', 'units.insert'])
    expect(findActions('no such words')).toEqual([])
  })

  it('puts every record in one filter only', () => {
    const all = Object.values(logKinds).flat()
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('exported records', () => {
  it('can be imported again, without the columns that are only for reading', () => {
    const file = toCsv([
      ['name', 'short_name', 'notes', 'verification', 'source_url'],
      ['A University', 'AU', '- first note', 'verified', 'https://example.org'],
    ])
    expect(readRecords('universities', file)).toEqual([
      { name: 'A University', short_name: 'AU', notes: '- first note' },
    ])
    expect(() => readRecords('universities', 'name,short_name,rank\nA,B,1')).toThrow(/rank/)
    for (const { needed, more } of Object.values(importKinds) as {
      needed: string[]
      more: string[]
    }[])
      expect([...needed, ...more]).not.toContain('verification')
  })
})

describe('the timer', () => {
  const now = Date.parse('2026-12-24T12:00:00Z')
  const work = (more: Partial<Work>): Work => ({
    has_timer: true,
    has_address: true,
    ticked_at: '2026-12-24T11:59:30Z',
    last_run: null,
    runs_24h: 0,
    kinds: [],
    problems: [],
    ...more,
  })
  it('is called fine only while it really runs', () => {
    expect(timerState(work({}), now)).toEqual([true, 'The timer looks for work every minute.'])
    for (const [more, text] of [
      [{ has_timer: false }, /not installed/],
      [{ has_address: false }, /address/],
      [{ ticked_at: null }, /not run yet/],
      [{ ticked_at: '2026-12-24T11:40:00Z' }, /more than ten minutes/],
    ] as const) {
      const [isFine, words] = timerState(work(more), now)
      expect(isFine).toBe(false)
      expect(words).toMatch(text)
    }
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
