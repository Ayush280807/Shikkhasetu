/**
 * Used by scripts/build.mjs, never by the browser. It writes the public pages as finished HTML,
 * so that they appear before any script has run, and search engines and link previews can read
 * them. The browser then takes over the same HTML, see main.tsx.
 */
import { dehydrate, type QueryClient, type QueryKey } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouter,
  StaticRouterProvider,
} from 'react-router'
import { PageLoading } from '@/app/PageLoading'
import { createQueries, Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { Head } from '@/components/Head'
import { prepareRichText } from '@/components/ui/RichText'
import { loadAllPapers } from '@/features/exam/allPapers'
import { paperHead } from '@/features/exam/exam'
import { streamsQuery, usualVersion, versionSubjectsQuery } from '@/features/student/academics'
import {
  coverageQuery,
  universitiesQuery,
  universityHead,
} from '@/features/universities/universities'
import { pageMark } from '@/lib/pageMark'
import { SITE } from '@/lib/site'
import { isConfigured } from '@/lib/supabase'

/** Pages that search engines may list. */
const listed = [
  '/',
  '/important-questions',
  '/universities',
  '/features',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/register',
  '/login',
]
const unlisted = ['/forgot-password', '/reset-password']

const DATABASE = import.meta.env.VITE_SUPABASE_URL
const handler = createStaticHandler(routes)

async function draw(path: string, queries: QueryClient) {
  const context = await handler.query(new Request(SITE + path))
  if (context instanceof Response) throw new Error(`${path} leads to another page`)
  const html = renderToString(
    <Providers data={queries}>
      <StaticRouterProvider
        router={createStaticRouter(handler.dataRoutes, context)}
        context={context}
        hydrate={false}
      />
    </Providers>,
  )
  // React writes the tags of <Head> first.
  const head = /^(?:<title>[^<]*<\/title>|<(?:meta|link)\b[^>]*>)*/.exec(html)![0]
  return { head, body: html.slice(head.length) }
}

/** The streams and papers as they are now. Without them the browser asks for them later. */
async function loadContent(queries: QueryClient): ReturnType<typeof loadAllPapers> {
  const nothing = { streams: [], papers: new Map() }
  if (!isConfigured) return nothing
  try {
    const [content] = await Promise.all([
      loadAllPapers(queries),
      queries.fetchQuery(universitiesQuery),
      queries.fetchQuery(coverageQuery),
    ])
    return content
  } catch (error) {
    console.warn(`The question papers are not part of this build: ${(error as Error).message}`)
    return nothing
  }
}

const asData = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')

/**
 * Returns every file to write next to the scripts: its name and its text.
 * `mathsStyles` is the address of the styles for maths. `most` limits how many papers are finished
 * pages, so that tests do not have to wait for all of them.
 */
export async function renderSite(template: string, mathsStyles: string, most = Infinity) {
  const files = new Map<string, string>()
  const fill = (head: string, mark: string, body: string, data = '') =>
    template
      .replace('<title>ShikkhaSetu</title>', () => head)
      .replace('</head>', () =>
        body.includes('data-renderer')
          ? `<link rel="stylesheet" crossorigin href="${mathsStyles}" /></head>`
          : '</head>',
      )
      .replace(
        '<div id="root"></div>',
        () => `<div id="root" data-page="${mark}">${body}</div>${data}`,
      )
  // For pages that the browser draws. It connects to the database while the scripts still load.
  const unfinished = (head: string, intro?: ReactNode) =>
    fill(
      head + (isConfigured ? `<link rel="preconnect" crossorigin href="${DATABASE}" />` : ''),
      '',
      renderToStaticMarkup(
        <>
          {intro}
          <PageLoading />
        </>,
      ),
    )

  async function write(file: string, path: string, queries = createQueries(), mark = path) {
    const { head, body } = await draw(path, queries)
    const { queries: known } = dehydrate(queries)
    const data = known.length
      ? `<script type="application/json" id="page-data">${asData({ queries: known })}</script>`
      : ''
    files.set(file, fill(head, pageMark(mark), body, data))
  }

  const queries = createQueries()
  const [{ streams, papers }] = await Promise.all([loadContent(queries), prepareRichText()])
  /** A copy that holds only what one page shows. */
  const only = (...keys: QueryKey[]) => {
    const some = createQueries()
    if (streams.length) for (const key of keys) some.setQueryData(key, queries.getQueryData(key))
    return some
  }

  const shownOn: Record<string, QueryKey[]> = {
    '/important-questions': [streamsQuery.queryKey],
    '/universities': [universitiesQuery.queryKey, coverageQuery.queryKey],
  }
  for (const path of [...listed, ...unlisted])
    await write(
      path === '/' ? 'index.html' : `${path.slice(1)}/index.html`,
      path,
      shownOn[path] && only(...shownOn[path]),
    )
  const addresses = [...listed]
  // The browser draws the page of a university. Search engines get its name and what is on it.
  for (const university of queries.getQueryData(universitiesQuery.queryKey) ?? []) {
    if (!university.slug) continue
    const path = `/universities/${university.slug}`
    const about = universityHead(university)
    const head = renderToString(
      <StaticRouter location={path}>
        <Head {...about} />
      </StaticRouter>,
    )
    const intro = (
      <div className="sr-only">
        <h1>{university.name}</h1>
        <p>{about.description}</p>
      </div>
    )
    files.set(`${path.slice(1)}/index.html`, unfinished(head, intro))
    addresses.push(path)
  }
  for (const stream of streams) {
    const path = `/important-questions/${stream.slug}`
    const { queryKey } = versionSubjectsQuery(usualVersion(stream)!.id)
    await write(`${path.slice(1)}/index.html`, path, only(streamsQuery.queryKey, queryKey))
    addresses.push(path)
  }

  // Each paper is a finished page under its home address. The same paper under other addresses
  // has only its title and description, for link previews. The browser draws the rest.
  // A paper that the official document only names is not worth finding.
  const homes = [...papers]
    .filter(([end, { home, units, questions }]) => {
      return end.startsWith(`${home}/`) && units.length + questions.length > 0
    })
    .map(([end]) => end)
  // A test that wants fewer gets some of every university.
  const step = Math.max(1, Math.floor(homes.length / most))
  const finished = new Set(homes.filter((_, i) => i % step === 0).slice(0, most))
  addresses.push(...homes.map((end) => `/important-questions/${end}`))
  for (const [end, paper] of papers) {
    const path = `/important-questions/${end}`
    const file = `${decodeURIComponent(path).slice(1)}/index.html`
    if (finished.has(end)) {
      const one = createQueries()
      one.setQueryData(['exam-paper', ...end.split('/').map(decodeURIComponent)], paper)
      await write(file, path, one)
    } else {
      const head = renderToString(
        <StaticRouter location={path}>
          <Head {...paperHead(paper, path)} />
        </StaticRouter>,
      )
      files.set(file, unfinished(head))
    }
  }

  await write('404.html', '/page-that-does-not-exist', undefined, '*')
  // Everything behind the log-in starts from this page, and papers that are newer than the build.
  files.set('shell.html', unfinished('<title>ShikkhaSetu</title>'))

  files.set(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${addresses.map((path) => `<url><loc>${SITE}${path.replaceAll('&', '&amp;')}</loc></url>`).join('\n')}
</urlset>
`,
  )
  files.set(
    'robots.txt',
    `# Pages behind the log-in hold nothing for search engines.
User-agent: *
Disallow: /app/
Disallow: /teach
Disallow: /admin
Disallow: /onboarding

Sitemap: ${SITE}/sitemap.xml
`,
  )
  return files
}
