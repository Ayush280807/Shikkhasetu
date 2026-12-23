import { useLocation } from 'react-router'
import { SITE } from '@/lib/site'

export type HeadProps = {
  /** The title of the browser tab. */
  title: string
  /** One or two sentences for search results and link previews. Private pages have none. */
  description?: string
  /** Keeps a page out of search results. */
  hidden?: boolean
  /** The address for search engines, if the same page can be found under several. */
  home?: string
  /** Facts about the page for search engines, in the words of schema.org. */
  facts?: object
}

/** What stands in the head of the page. React moves these tags there, and away with the page. */
export function Head({ title, description, hidden = false, home, facts }: HeadProps) {
  const { pathname } = useLocation()
  // The same papers open inside the app, but only the public address is for everyone.
  const address = SITE + (home ?? pathname.replace(/^\/app(?=\/important-questions)/, ''))
  return (
    <>
      <title>{`${title} | ShikkhaSetu`}</title>
      {hidden && <meta name="robots" content="noindex" />}
      {description && (
        <>
          <meta name="description" content={description} />
          <link rel="canonical" href={address} />
          <meta property="og:site_name" content="ShikkhaSetu" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={address} />
          <meta property="og:image" content={`${SITE}/social.jpg`} />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta
            property="og:image:alt"
            content="ShikkhaSetu. Every student deserves a teacher who never gives up."
          />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
      {facts && (
        <script
          type="application/ld+json"
          // A name with "<" in it must not end the tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(facts).replaceAll('<', '\\u003c') }}
        />
      )}
    </>
  )
}

/** The way from the list of streams to this page, for search engines. */
export const breadcrumbs = (steps: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(({ name, path }, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: SITE + path,
  })),
})
