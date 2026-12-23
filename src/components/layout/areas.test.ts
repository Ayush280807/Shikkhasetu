import { matchRoutes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import type { Role } from '@/features/auth/auth'
import { type Part, partOf, parts } from '@/lib/platform'
import { areasFor, groupsFor } from './areas'

const links = (...input: Parameters<typeof groupsFor>) =>
  groupsFor(...input).flatMap(({ items }) => items.map((item) => item.to))
const owner: Role[] = ['student', 'admin', 'owner']

describe('the menu', () => {
  it('leads only to pages that exist', () => {
    for (const area of ['app', 'teach', 'admin'] as const) {
      const all = links(area, owner)
      expect(new Set(all).size).toBe(all.length)
      for (const to of all) {
        // Unknown addresses match the page for everything else, which is written as *.
        const found = matchRoutes(routes, to)
          ?.at(-1)
          ?.route.path?.replace(/\/:id\?$/, '')
        expect(found, to).toBe(to)
      }
    }
  })

  it('shows each role only its own pages', () => {
    expect(links('admin', ['student'])).toEqual([])
    const reviewer = links('admin', ['reviewer'])
    expect(reviewer).toContain('/admin/reports')
    expect(reviewer).not.toContain('/admin/users')
    const admin = links('admin', ['admin'])
    expect(admin).toEqual(expect.arrayContaining([...reviewer, '/admin/users', '/admin/work']))
    for (const page of ['/admin/ai', '/admin/settings', '/admin/security']) {
      expect(admin, page).not.toContain(page)
      expect(links('admin', owner), page).toContain(page)
    }
    expect(areasFor(['student'])).toEqual(['app'])
    expect(areasFor(['student', 'teacher'])).toEqual(['app', 'teach'])
  })

  it('leaves out the parts that the owner has closed', () => {
    const all = links('app', ['student'])
    for (const [part, gone] of Object.entries({
      papers: ['/app/papers'],
      practice: ['/app/practice'],
      classes: ['/app/classes'],
      news: ['/app/news'],
    }) as [Part, string[]][])
      expect(links('app', ['student'], [part])).toEqual(all.filter((to) => !gone.includes(to)))
    expect(areasFor(['student', 'teacher'], ['classes'])).toEqual(['app'])
    // The administration belongs to no part, so it can never be closed.
    expect(links('admin', owner, Object.keys(parts) as Part[])).toEqual(links('admin', owner))
  })
})

it('knows which part a page belongs to', () => {
  expect(partOf('/app/papers/new')).toBe('papers')
  expect(partOf('/teach')).toBe('classes')
  expect(partOf('/app/assignments/5')).toBe('classes')
  for (const page of ['/app', '/app/quizzes', '/app/newspaper', '/teachers', '/admin/papers', '/'])
    expect(partOf(page), page).toBe(null)
})
