// Tests the public pages of the production build in a real browser (installed Chrome or Edge).
// Usage: npm run build, then npm run test:browser [-- folder-for-screenshots]
// Set SITE_FOLDER to test another build than dist/, or SITE_URL to test a deployed site.
import { createServer } from 'node:http'
import { join } from 'node:path'
import axe from 'axe-core'
import { chromium } from 'playwright-core'
import { createSite } from '../tests/support/site.ts'

const shots = process.argv[2]
const failures = []
const check = (ok, message) => {
  if (!ok) failures.push(message)
}

let server
let base = process.env.SITE_URL?.replace(/\/$/, '')
if (!base) {
  const open = await createSite(process.env.SITE_FOLDER ?? 'dist')
  server = createServer((request, response) => void open(request, response))
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${server.address().port}`
}

// What search engines and link previews read, before any script has run ------------

const unescape = (text) =>
  text
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
const read = (html, pattern) => unescape(pattern.exec(html)?.[1] ?? '')

/** Every address in the sitemap must lead to a finished page with its own words. */
async function checkSearchPages() {
  const map = await (await fetch(`${base}/sitemap.xml`)).text()
  const listed = [...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => new URL(address))
  const robots = await (await fetch(`${base}/robots.txt`)).text()
  check(robots.includes(`Sitemap: ${listed[0]?.origin}/sitemap.xml`), 'robots.txt has no sitemap')
  const closed = [...robots.matchAll(/^Disallow: (.+)$/gm)].map(([, path]) => path)
  for (const { pathname } of listed)
    check(!closed.some((path) => pathname.startsWith(path)), `robots.txt closes ${pathname}`)

  // There are more than a thousand papers, all made the same way, so every 20th is enough.
  const isPaper = ({ pathname }) => pathname.split('/').length > 3
  const pages = listed.filter((page) => !isPaper(page))
  check(pages.length >= 9, `the sitemap lists only ${pages.length} pages`)
  const queue = [...pages, ...listed.filter(isPaper).filter((_, i) => i % 20 === 0)]
  const count = queue.length
  const seen = new Set()
  const worker = async () => {
    for (let page = queue.shift(); page; page = queue.shift()) {
      const answer = await fetch(base + page.pathname, { headers: { 'Accept-Encoding': 'gzip' } })
      const html = await answer.text()
      const title = read(html, /<title>(.*?)<\/title>/)
      const description = read(html, /<meta name="description" content="(.*?)"/)
      const problem = (message) => failures.push(`${page.pathname} for search engines: ${message}`)
      if (answer.status !== 200) problem(`answers ${answer.status}`)
      if (html.split('<h1').length !== 2) problem('needs exactly one main heading')
      if (html.split('<title>').length !== 2) problem('needs exactly one title')
      if (html.includes('noindex')) problem('is listed and hidden at the same time')
      const most = isPaper(page) ? 200 : 95
      if (title.length < 10 || title.length > most) problem(`the title has ${title.length} letters`)
      if (description.length < 70 || description.length > 250)
        problem(`the description has ${description.length} letters`)
      for (const text of [title, description]) {
        if (seen.has(text)) problem(`shares its title or description: ${text}`)
        seen.add(text)
      }
      if (read(html, /<link rel="canonical" href="(.*?)"/) !== page.href.replace(/&amp;/g, '&'))
        problem('has another canonical address')
      for (const [, facts] of html.matchAll(
        /<script type="application\/ld\+json">(.*?)<\/script>/g,
      ))
        JSON.parse(facts)
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return count
}

/** Answers that people do not see, but browsers and search engines do. */
async function checkAnswers() {
  const get = (path) => fetch(base + path, { redirect: 'manual' })
  const missing = await get('/no-such-page')
  check(missing.status === 404, `an unknown address answers ${missing.status}`)
  check((await missing.text()).includes('noindex'), 'the 404 page is not hidden from search')
  check((await get('/roadmap')).status === 308, '/roadmap does not lead to the features')
  check((await get('/about/')).status === 308, '/about/ is a second address of /about')
  for (const path of ['/app', '/app/tutor/12', '/teach', '/admin/users', '/onboarding'])
    check((await get(path)).status === 200, `${path} cannot be opened directly`)
  const picture = await get('/social.jpg')
  check(picture.headers.get('content-type') === 'image/jpeg', 'the preview picture is missing')
  const { icons } = await (await get('/site.webmanifest')).json()
  for (const { src } of icons) check((await get(src)).status === 200, `${src} is missing`)

  const home = await get('/')
  const policy = home.headers.get('content-security-policy') ?? ''
  for (const rule of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'"])
    check(policy.includes(rule), `the content security policy misses ${rule}`)
  check(!/script-src[^;]*unsafe/.test(policy), 'the policy allows unsafe scripts')
  check(home.headers.get('x-content-type-options') === 'nosniff', 'nosniff is missing')
  const script = /src="(\/assets\/[^"]+)"/.exec(await home.text())?.[1]
  const caching = (await get(script)).headers.get('cache-control') ?? ''
  check(caching.includes('immutable'), 'scripts are not kept by the browser')
}

// In the browser -------------------------------------------------------------------

const launch = (channel) => chromium.launch({ channel })
const browser = await launch('chrome').catch(() => launch('msedge'))

async function openPage(width, path, reducedMotion = 'reduce', height = 800) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  // The first page of a new browser can take a while on a busy computer.
  page.setDefaultNavigationTimeout(30_000)
  const label = `${path} at ${width}px`
  page.on('pageerror', (error) => failures.push(`${label}: page error: ${error.message}`))
  page.on('console', (message) => {
    // The browser itself reports the planned 404 of the missing page.
    if (message.type() === 'error' && !(path === MISSING && /404/.test(message.text())))
      failures.push(`${label}: console: ${message.text()}`)
  })
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => (window.first = document.querySelector('h1'))),
  )
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  return { page, label, close: () => context.close() }
}

/** Layout and accessibility on every page, screen size and in both sets of colours. */
async function auditPage(width, path) {
  const { page, label, close } = await openPage(width, path)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  check(overflow <= 0, `${label}: content is ${overflow}px wider than the screen`)
  // If React had to draw the page again, the finished HTML was different or not used.
  const kept = await page.evaluate(() => window.first === document.querySelector('h1'))
  check(kept, `${label}: the finished page was thrown away and drawn again`)
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  await page.evaluate(axe.source)
  const violations = await page.evaluate(async () => {
    // The page starts in the colours of the device, which are light here.
    const root = document.documentElement
    delete root.dataset.theme
    const dark = await window.axe.run()
    root.dataset.theme = 'light'
    const light = await window.axe.run({ runOnly: ['color-contrast'] })
    return [...dark.violations, ...light.violations.map((v) => ({ ...v, id: `light ${v.id}` }))]
  })
  for (const v of violations) {
    failures.push(`${label}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  }
  if (shots) {
    const name = `${path.replaceAll('/', '') || 'home'}-${width}.png`
    await page.screenshot({ path: join(shots, name), fullPage: true })
  }
  await close()
}

/** Every link on the public pages must lead to a real section or page. */
async function checkLinks() {
  const { page, close } = await openPage(1280, '/')
  const targets = new Set()
  for (const path of ['/', '/features', '/about', '/contact', '/privacy', '/terms']) {
    await page.goto(base + path)
    for (const href of await page.$$eval('a[href]', (all) =>
      all.map((a) => a.getAttribute('href')),
    ))
      if (!href.startsWith('http')) targets.add(new URL(href, base + path).href.slice(base.length))
  }
  for (const target of targets) {
    await page.goto(base + target)
    await page.waitForSelector('h1')
    const hash = target.split('#')[1]
    if (hash) check(await page.$(`[id="${hash}"]`), `link ${target} has no matching section`)
    check(!(await page.title()).includes('not found'), `link ${target} leads to a missing page`)
  }
  await close()
  return targets.size
}

async function checkNavigation() {
  const { page, close } = await openPage(375, '/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page
    .getByRole('navigation', { name: 'Mobile' })
    .getByRole('link', { name: 'How it works' })
    .click()
  await page.waitForTimeout(300)
  const top = await page.$eval('#how', (section) => section.getBoundingClientRect().top)
  check(top >= 0 && top < 200, `"How it works" scrolled to the wrong place (top: ${top})`)
  check(!(await page.locator('#mobile-menu').isVisible()), 'mobile menu stayed open')
  await close()
}

/** Completes the lesson in Bengali using only the keyboard. */
async function checkLesson() {
  const { page, close } = await openPage(375, '/')
  const bengali = () =>
    page.evaluate(() =>
      [...document.fonts].some((f) => f.family.includes('Bengali') && f.status === 'loaded'),
    )
  check(!(await bengali()), 'the Bengali font is downloaded before anyone needs it')
  await page.getByRole('radio', { name: 'English' }).focus()
  await page.keyboard.press('ArrowRight') // wraps round to Bengali
  for (const name of ['ডান দিক', 'বাঁ দিক']) {
    await page.getByRole('button', { name }).focus()
    await page.keyboard.press('Enter')
  }
  check(await page.getByText('34 পেয়ে গেছি').isVisible(), 'lesson did not finish in Bengali')
  await page.evaluate(() => document.fonts.ready)
  check(await bengali(), 'Bengali font did not load')
  await close()
}

/** The page moves only for people who want that, and nothing stays hidden. */
async function checkMotion() {
  const hidden = () =>
    [...document.querySelectorAll('[data-rise], [data-rows] > *')].filter(
      (part) => getComputedStyle(part).opacity !== '1',
    ).length
  const extras = () =>
    performance.getEntriesByType('resource').filter((e) => /\/(story|lenis)-/.test(e.name)).length
  const rides = () => !!document.querySelector('.crossing[data-playing]')
  const still = await openPage(1280, '/')
  await still.page.waitForTimeout(3000)
  check(!(await still.page.evaluate(hidden)), 'parts are hidden although less motion is wanted')
  check(!(await still.page.evaluate(extras)), 'animations are downloaded for less motion')
  check(!(await still.page.evaluate(rides)), 'the drive over the bridge plays for less motion')
  await still.close()

  // Every sign on the bridge has to come into full sight, also on a small phone or in a low window.
  async function ride(width, height) {
    const { page, close } = await openPage(width, '/', 'no-preference', height)
    await page.waitForFunction(rides)
    const seen = new Set()
    const end = await page.evaluate(() => document.querySelector('.crossing').offsetHeight)
    for (let y = 0; y < end; y += 60) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y)
      await page.waitForTimeout(100)
      const names = await page.evaluate(() =>
        [...document.querySelectorAll('.crossing-sign')]
          .filter((sign) => {
            const { left, right, top } = sign.getBoundingClientRect()
            return left >= -8 && right <= innerWidth + 8 && top >= 0
          })
          .map((sign) => sign.querySelector('h3').textContent),
      )
      names.forEach((name) => seen.add(name))
    }
    check(
      seen.size === 4,
      `at ${width} x ${height} only these signs are seen: ${[...seen].join(', ')}`,
    )
    await close()
  }

  async function read(path) {
    const { page, close } = await openPage(1280, path, 'no-preference')
    await page.waitForFunction(hidden)
    // The page is read down to its end, and then opened again with one jump to the end.
    for (let i = 0; i < 60 && (await page.evaluate(hidden)); i++) {
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(150)
    }
    await page.waitForTimeout(1200)
    check(!(await page.evaluate(hidden)), `${path}: parts stay hidden after scrolling`)
    await page.evaluate(() => scrollTo(0, 0))
    await page.reload()
    await page.waitForFunction(hidden)
    await page.keyboard.press('End')
    await page.waitForTimeout(2500)
    check(!(await page.evaluate(hidden)), `${path}: parts stay hidden after a jump to the end`)
    await close()
  }
  await Promise.all([ride(375, 553), ride(1280, 800)])
  await Promise.all([ride(568, 588), ride(1024, 600)])
  await Promise.all([read('/'), read('/features')])
  // Without the live records, as in the check on GitHub, the list of universities is empty.
  const list = await (await fetch(`${base}/universities`)).text()
  await Promise.all([
    read(list.includes('data-rise') ? '/universities' : '/terms'),
    read('/privacy'),
  ])
}
async function checkWeight() {
  const { page, close } = await openPage(375, '/', 'no-preference')
  // The animations come last.
  await page.waitForFunction(() => document.querySelector('[data-rise][style*="opacity"]'))
  const kilobytes = await page.evaluate(() =>
    Math.round(
      performance.getEntries().reduce((sum, entry) => sum + (entry.transferSize ?? 0) / 1024, 0),
    ),
  )
  check(kilobytes < MOST, `the first visit downloads ${kilobytes} KB, more than ${MOST}`)
  await close()
  return kilobytes
}

const MISSING = '/no-such-page'
/** KB that a first visit may download. Vercel packs the same files less tightly than our server. */
const MOST = process.env.SITE_URL ? 320 : 300
const widths = [375, 768, 1280]
const paths = ['/', '/important-questions', '/features', '/register', '/privacy', MISSING]
let links = 0
let pages = 0
let weight = 0
const tasks = [
  checkAnswers,
  async () => (pages = await checkSearchPages()),
  async () => (links = await checkLinks()),
  async () => (weight = await checkWeight()),
  checkNavigation,
  checkLesson,
  checkMotion,
  ...widths.flatMap((width) => paths.map((path) => () => auditPage(width, path))),
]

// Two pages at a time: faster than one by one, without overloading a small laptop.
async function worker() {
  for (let task = tasks.shift(); task; task = tasks.shift()) {
    await task().catch((error) => failures.push(String(error.stack ?? error)))
  }
}

try {
  await Promise.all([worker(), worker()])
} finally {
  await browser.close()
  server?.closeAllConnections()
  server?.close()
}

if (failures.length) {
  console.error(`FAILED (${failures.length})\n- ${failures.join('\n- ')}`)
  process.exitCode = 1
} else {
  console.log(
    `PASSED: ${widths.length * paths.length} page audits, ${pages} pages for search engines, ${links} links, ${weight} KB first visit, mobile navigation, keyboard lesson, motion`,
  )
}
