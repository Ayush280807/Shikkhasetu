import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { expect, it } from 'vitest'
import { SITE } from '@/lib/site'
import { breadcrumbs, Head, type HeadProps } from './Head'

const head = (path: string, props: Partial<HeadProps> = {}) =>
  renderToStaticMarkup(
    <StaticRouter location={path}>
      <Head title="Data Structures" description="Forty questions." {...props} />
    </StaticRouter>,
  )
const canonical = (html: string) => /rel="canonical" href="([^"]*)"/.exec(html)?.[1]

it('names one address for a page, without the search and without the way through the app', () => {
  expect(canonical(head('/important-questions/ee?semester=3'))).toBe(
    `${SITE}/important-questions/ee`,
  )
  expect(canonical(head('/app/important-questions/ee'))).toBe(`${SITE}/important-questions/ee`)
  const shared = head('/important-questions/ee/2018/M1', {
    home: '/important-questions/ce/2018/M1',
  })
  expect(canonical(shared)).toBe(`${SITE}/important-questions/ce/2018/M1`)
  expect(shared).toContain(`property="og:url" content="${SITE}/important-questions/ce/2018/M1"`)
})

it('keeps private and missing pages out of search results', () => {
  const html = head('/app/settings', { description: undefined, hidden: true })
  expect(html).toContain('<meta name="robots" content="noindex"/>')
  expect(canonical(html)).toBeUndefined()
  expect(html).toContain('<title>Data Structures | ShikkhaSetu</title>')
})

it('does not let a name end the block of facts', () => {
  const name = '</script><script>alert(1)</script>'
  const html = head('/', { facts: breadcrumbs([{ name, path: '/a' }]) })
  expect(html.match(/<\/script>/g)).toHaveLength(1)
  const facts = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)![1]!
  expect(JSON.parse(facts).itemListElement[0].name).toBe(name)
})
