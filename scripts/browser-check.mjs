// Tests the production build in a real browser (installed Chrome or Edge).
// Usage: npm run build, then npm run test:browser [-- folder-for-screenshots]
// Set SITE_URL to test a deployed site instead of the local build.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import axe from 'axe-core'
import { chromium } from 'playwright-core'

const dist = resolve('dist')
const shots = process.argv[2]
const failures = []
const check = (ok, message) => {
  if (!ok) failures.push(message)
}

// Serve dist/ with the same headers and page fallback that vercel.json sets in production.
const vercel = JSON.parse(await readFile('vercel.json', 'utf8'))
const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]))
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  let file = resolve(join(dist, path))
  if (!file.startsWith(dist + sep) || !extname(file)) file = join(dist, 'index.html')
  try {
    const body = await readFile(file)
    response.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'text/plain' })
    response.end(body)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = process.env.SITE_URL?.replace(/\/$/, '') ?? `http://127.0.0.1:${server.address().port}`

const launch = (channel) => chromium.launch({ channel })
const browser = await launch('chrome').catch(() => launch('msedge'))

async function openPage(width, path) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const label = `${path} at ${width}px`
  page.on('pageerror', (error) => failures.push(`${label}: page error: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`${label}: console: ${message.text()}`)
  })
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  return { page, label, close: () => context.close() }
}

/** Layout and accessibility (including colour contrast) on every page and screen size. */
async function auditPage(width, path) {
  const { page, label, close } = await openPage(width, path)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  check(overflow <= 0, `${label}: content is ${overflow}px wider than the screen`)
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate(() => window.axe.run())
  for (const v of violations) {
    failures.push(`${label}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  }
  if (shots) {
    const name = `${path.replaceAll('/', '') || 'home'}-${width}.png`
    await page.screenshot({ path: join(shots, name), fullPage: true })
  }
  await close()
}

/** Every link on the landing page must lead to a real section or page. */
async function checkLinks() {
  const { page, close } = await openPage(1280, '/')
  const targets = await page.$$eval('a[href]', (links) => [
    ...new Set(links.map((link) => link.getAttribute('href'))),
  ])
  for (const target of targets) {
    await page.goto(base + (target.startsWith('#') ? `/${target}` : target))
    await page.waitForSelector('h1')
    const hash = target.split('#')[1]
    if (hash) check(await page.$(`[id="${hash}"]`), `link ${target} has no matching section`)
    check(!(await page.title()).includes('not found'), `link ${target} leads to a missing page`)
  }
  await close()
  return targets.length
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
  await page.getByRole('radio', { name: 'English' }).focus()
  await page.keyboard.press('ArrowRight') // wraps round to Bengali
  for (const name of ['ডান দিক', 'বাঁ দিক']) {
    await page.getByRole('button', { name }).focus()
    await page.keyboard.press('Enter')
  }
  check(await page.getByText('34 পেয়ে গেছি').isVisible(), 'lesson did not finish in Bengali')
  const fontLoaded = await page.evaluate(() =>
    [...document.fonts].some((f) => f.family.includes('Bengali') && f.status === 'loaded'),
  )
  check(fontLoaded, 'Bengali font did not load')
  if (shots)
    await page.screenshot({
      path: join(shots, 'lesson-bn-375.png'),
      fullPage: true,
      clip: { x: 0, y: 560, width: 375, height: 620 },
    })
  await close()
}

let links = 0
const widths = [375, 768, 1280]
const paths = ['/', '/important-questions', '/features', '/register', '/privacy', '/no-such-page']
const tasks = [
  async () => (links = await checkLinks()),
  checkNavigation,
  checkLesson,
  ...widths.flatMap((width) => paths.map((path) => () => auditPage(width, path))),
]

// Two pages at a time: faster than one by one, without overloading a small laptop.
async function worker() {
  for (let task = tasks.shift(); task; task = tasks.shift()) {
    await task().catch((error) => failures.push(String(error)))
  }
}

try {
  await Promise.all([worker(), worker()])
} finally {
  await browser.close()
  server.close()
}

if (failures.length) {
  console.error(`FAILED (${failures.length})\n- ${failures.join('\n- ')}`)
  process.exitCode = 1
} else {
  console.log(
    `PASSED: ${widths.length * paths.length} page audits, ${links} links, mobile navigation, keyboard lesson`,
  )
}
