/**
 * Walks through the whole product in a real browser, as a student, a teacher and an
 * administrator. The website, database rules and backend functions are the real ones. Only
 * Supabase's hosting and the AI company are replaced by the stand-ins in tests/support, so
 * this proves how the product behaves, not how good real AI answers are.
 *
 * Usage: npm run test:journeys [-- folder-for-screenshots]
 */
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import axe from 'axe-core'
import { type BrowserContext, chromium, type Page } from 'playwright-core'
import { createApi, hash } from '../support/api.ts'
import { createDatabase } from '../support/database.ts'
import { fakeProvider } from '../support/fakeProvider.ts'
import { makautPaper } from '../support/papers.ts'
import { startServer } from '../support/server.ts'
import { totpCode } from '../support/totp.ts'

const PORT = 4599
const base = `http://127.0.0.1:${PORT}`
const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const password = `Aa1-${randomUUID()}`
const failures: string[] = []
const check = (ok: unknown, message: string) => {
  if (!ok) failures.push(message)
}

const d = await createDatabase()
const ai = fakeProvider()
const api = createApi(d, ai.provider, base)
// An ordinary account. The address in the server's settings makes it the owner.
await d.createUser('Admin')
api.nameOwner('admin@example.test')
await d.setup(
  `update auth.users set encrypted_password = ${hash('$1')} where email = 'admin@example.test'`,
  [password],
)
await d.setup('update public.ai_limits set per_minute = 60, per_day = 200')

const server = await startServer(
  { api, port: PORT, onProblem: (problem) => failures.push(problem) },
  { folder: 'node_modules/.cache/journey-site', papers: 150 },
)
// The microphone of this browser plays a beep every second, so recordings are real files.
const launch = (channel: string) =>
  chromium.launch({ channel, args: ['--use-fake-device-for-media-stream'] })
const browser = await launch('chrome').catch(() => launch('msedge'))

/** One person with their own browser profile, and short names for common actions. */
async function person(name: string) {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    reducedMotion: 'reduce',
  })
  // The list of leaked passwords is an outside service. Here it answers "not found".
  await context.route('https://api.pwnedpasswords.com/**', (route) => route.fulfill({ body: '' }))
  const page: Page = await context.newPage()
  page.setDefaultTimeout(12_000)
  // The first page of a new browser can take long on a busy computer.
  page.setDefaultNavigationTimeout(30_000)
  page.on('pageerror', (error) => failures.push(`${name}: page error: ${error.message}`))
  page.on('console', (message) => {
    // Refused requests are part of some tests. Everything else should be silent.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
      failures.push(`${name} at ${page.url()}: console: ${message.text()}`)
    }
  })
  const exact = { exact: true }
  return {
    name,
    page,
    go: (path: string) => page.goto(base + path),
    fill: (label: string, value: string) => page.getByLabel(label, exact).fill(value),
    pick: (label: string, option: string | { label: string }) =>
      page.getByLabel(label, exact).selectOption(option),
    click: (label: string) =>
      page
        .getByRole('button', { name: label, ...exact })
        .first()
        .click(),
    link: (label: string) =>
      page
        .getByRole('link', { name: label, ...exact })
        .first()
        .click(),
    tick: (label: string | RegExp) => page.getByLabel(label).first().check(),
    /** Chooses the option that contains this text. */
    async choose(label: string, text: string) {
      const option = page.getByLabel(label, exact).locator('option', { hasText: text }).first()
      await option.waitFor({ state: 'attached' })
      await page.getByLabel(label, exact).selectOption(await option.getAttribute('value'))
    },
    /** Types into a searchable field and chooses the entry that begins with this text. */
    async find(label: string, typed: string, name: string) {
      const field = page.getByRole('combobox', { name: label, ...exact })
      await field.fill(typed)
      const entry = page.getByRole('option').filter({ hasText: name }).first()
      await entry.click()
      check((await field.inputValue()).startsWith(name), `${label} does not show “${name}”`)
    },
    see: (text: string | RegExp) => page.getByText(text).first().waitFor(),
    heading: (text: string | RegExp) => page.getByRole('heading', { name: text }).first().waitFor(),
    async confirm(label: string, answer: string) {
      await page
        .getByRole('button', { name: label, ...exact })
        .first()
        .click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: answer, ...exact })
        .click()
    },
    /** Turns a switch, and waits until the server has accepted it. */
    async turn(label: string, state: 'on' | 'off') {
      const button = page.getByRole('switch', { name: label, ...exact })
      await button.click()
      await page
        .locator(`[role=switch][aria-checked=${state === 'on'}]:enabled`)
        .and(button)
        .waitFor()
    },
    /** Accessibility on a wide screen in both colour themes, and no sideways scrolling on a phone. */
    async audit(label: string) {
      await page.getByRole('main').getByRole('heading', { level: 1 }).waitFor()
      await page.evaluate(axe.source)
      const violations = await page.evaluate(async () => {
        const { axe: tool } = window as unknown as { axe: typeof axe }
        const root = document.documentElement
        const before = root.dataset.theme
        delete root.dataset.theme
        const dark = await tool.run()
        root.dataset.theme = 'light'
        const light = await tool.run({ runOnly: ['color-contrast'] })
        if (!before) delete root.dataset.theme
        const all = [
          ...dark.violations,
          ...light.violations.map((v) => ({ ...v, id: `light ${v.id}` })),
        ]
        return all.map(({ id, nodes }) => {
          const places = nodes.slice(0, 4).map((node) => {
            const { fgColor, bgColor, contrastRatio } = node.any[0]?.data ?? {}
            const colours = contrastRatio ? ` (${fgColor} on ${bgColor} is ${contrastRatio})` : ''
            return node.target.join(' ') + colours
          })
          return `${id}, ${nodes.length} places: ${places.join(', ')}`
        })
      })
      failures.push(...violations.map((v) => `${label}: ${v}`))
      if (shots) await page.screenshot({ path: join(shots, `${label}.png`), fullPage: true })
      await page.setViewportSize({ width: 360, height: 740 })
      // Charts need a moment to fit the new width.
      const fits = () =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth
      const ok = await page.waitForFunction(fits, null, { timeout: 5000 }).catch(() => null)
      check(ok, `${label}: wider than a phone screen`)
      if (shots) await page.screenshot({ path: join(shots, `${label}-phone.png`), fullPage: true })
      await page.setViewportSize({ width: 1280, height: 850 })
    },
    close: () => context.close(),
  }
}
type Person = Awaited<ReturnType<typeof person>>

async function register(p: Person, email: string) {
  await p.go('/register')
  await p.heading('Create your account')
  await p.fill('Name', p.name)
  await p.fill('Email', email)
  await p.fill('Password', password)
  await p.tick(/I am 18 or over/)
  await p.click('Create account')
  await p.heading('Set up your profile')
}
async function logIn(p: Person, email: string) {
  await p.fill('Email', email)
  await p.fill('Password', password)
  await p.click('Log in')
}
/** Opens a page as if the session had to be renewed, which happens every hour. */
async function later(p: Person, path: string) {
  await p.page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.endsWith('-auth-token')) continue
      localStorage[key] = JSON.stringify({ ...JSON.parse(localStorage[key]), expires_at: 1 })
    }
  })
  await p.go(path)
}
/** Presses a button that saves a file, and reads the file. */
async function saved(p: Person, label: string) {
  const download = p.page.waitForEvent('download')
  await p.click(label)
  return readFile((await (await download).path())!, 'utf8')
}

/** A browser without a screen has no voices. This one notes what it should say. */
function noteVoices() {
  const said: string[] = []
  let current: Sentence | undefined
  class Sentence {
    text: string
    onend?: () => void
    constructor(text: string) {
      this.text = text
    }
  }
  const voice = (name: string, lang: string, localService: boolean) => ({
    voiceURI: name,
    name,
    lang,
    localService,
  })
  const voices = [voice('Test voice', 'en-IN', true), voice('Far voice', 'bn-IN', false)]
  const device = Object.assign(new EventTarget(), {
    getVoices: () => voices,
    speak(sentence: Sentence) {
      current = sentence
      said.push(sentence.text)
    },
    cancel: () => (current = undefined),
  })
  Object.defineProperty(window, 'speechSynthesis', { value: device })
  Object.assign(window, {
    SpeechSynthesisUtterance: Sentence,
    said,
    endSentence: () => current?.onend?.(),
  })
}
/** Keeps every microphone that the page turned on, to see that all are off afterwards. */
function noteMicrophones() {
  const tracks: MediaStreamTrack[] = []
  const media = navigator.mediaDevices
  const open = media.getUserMedia.bind(media)
  media.getUserMedia = async (wanted) => {
    const stream = await open(wanted)
    tracks.push(...stream.getTracks())
    return stream
  }
  Object.assign(window, { tracks })
}

const visitor = await person('Visitor')
const student = await person('Rina Das')
const teacher = await person('Arun Sen')
const admin = await person('Admin')
const reviewer = await person('Mita')
const guest = await person('Sumana')
const chemist = await person('Mou')

const steps: [name: string, who: Person, run: (p: Person) => Promise<void>][] = [
  [
    'visitor finds important questions without an account',
    visitor,
    async (p) => {
      await p.go('/')
      await p.heading('Your syllabus and important questions')
      const known = (await d.setup<{ slug: string }>('select slug from public.programmes')).map(
        (row) => `/important-questions/${row.slug}`,
      )
      const linked = await p.page
        .locator('a[href^="/important-questions/"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!))
      check(linked.length > 15, 'the home page shows too few streams')
      for (const href of linked) check(known.includes(href), `${href} is not a stream`)
      await p.fill('Find your paper', 'PC-EE503')
      await p.click('Search')
      await p.heading('Papers matching “PC-EE503”')
      await p.page.goBack()
      // Colours follow the device. A choice stays after the page is loaded again.
      const display = () =>
        p.page.evaluate(() => {
          const { theme = 'dark', text = 'normal' } = document.documentElement.dataset
          return `${theme} ${text} ${getComputedStyle(document.documentElement).fontSize}`
        })
      check((await display()) === 'light normal 16px', 'the colours do not follow the device')
      await p.page.emulateMedia({ colorScheme: 'dark' })
      // The browser tells the page about it a moment later.
      await p.page
        .waitForFunction(() => !document.documentElement.dataset.theme, null, { timeout: 3000 })
        .catch(() => check(false, 'the colours do not change with the device'))
      await p.page.emulateMedia({ colorScheme: 'light' })
      await p.click('Colours and text size')
      await p.tick('Dark')
      await p.tick('Largest')
      await p.page.reload()
      check((await display()) === 'dark largest 20px', 'the chosen display was forgotten')
      await p.click('Colours and text size')
      await p.tick('Automatic')
      await p.tick('Normal')
      check((await display()) === 'light normal 16px', 'the usual display did not come back')
      await p.click('Close')
      const finished = async (path: string) => {
        const answer = await fetch(base + path)
        return `${answer.status} ${await answer.text()}`
      }
      check(/^200 .*PC-EE503/s.test(await finished('/important-questions/ee')), 'EE has no papers')
      check(/^404 .*noindex/s.test(await finished('/no-such-page')), 'a wrong address is not a 404')
      const map = await finished('/sitemap.xml')
      check(map.includes('/important-questions/ee</loc>'), 'the sitemap misses the streams')
      check(map.split('<loc>').length > 1000, 'the sitemap misses the papers')
      await p.link('See all courses')
      await p.heading('Important questions')
      await p.heading('Electronics and electrical')
      await p.audit('streams')
      await p.fill('Find a paper', 'control sys')
      await p.click('Search')
      await p.heading('Papers matching “control sys”')
      await p.see(/PC-EE503/)
      await p.audit('streams-search')
      await p.fill('Find a paper', 'zzzz')
      await p.click('Search')
      await p.see('No paper matches')
      await p.page.getByRole('link', { name: /^EE Electrical Engineering$/ }).click()
      await p.heading('EE: important questions')
      await p.pick('When were you admitted?', '2018')
      await p.link('Semester 5')
      await p.heading('Semester 5')
      await p.see('Elective: one of these')
      await p.audit('stream')
      await p.page.getByRole('link', { name: /PC-EE503/ }).click()
      await p.heading('Control System')
      await p.heading('Group C: 15 marks each')
      await p.see(/No teacher has checked these questions yet/)
      const answers = p.page.locator('details[open]')
      check(!(await answers.count()), 'the answers are open before anyone asks for them')
      await p.tick('Show all answers')
      await answers.first().waitFor()
      await p.audit('paper')
      const all = await p.page.locator('main details').count()
      await p.click('Mark as revised')
      await p.see(`1 of ${all} revised`)
      await p.page.reload()
      await p.see(`1 of ${all} revised`)
      await p.tick('Show all answers')
      await p.tick('Hide what I have revised')
      check((await p.page.locator('main details').count()) === all - 1, 'a revised question shows')
      await p.page.getByLabel('Hide what I have revised').uncheck()
      await p.pick('Show', '15')
      await p.tick('Only what to revise first')
      const some = await p.page.locator('main details').count()
      check(some > 0 && some < all, `the filters show ${some} of ${all} questions`)
      // On paper there are only the questions and answers.
      await p.page.emulateMedia({ media: 'print' })
      for (const hidden of ['banner', 'contentinfo'] as const)
        check(!(await p.page.getByRole(hidden).count()), `the ${hidden} is printed`)
      check(!(await p.page.getByLabel('Show', { exact: true }).isVisible()), 'filters are printed')
      if (shots) await p.page.screenshot({ path: join(shots, 'paper-print.png'), fullPage: true })
      await p.page.emulateMedia({ media: 'screen' })
      await p.page.getByRole('link', { name: 'Log in for a full answer' }).first().click()
      await p.heading('Log in')
      check(
        p.page.url().includes(encodeURIComponent('/app/important-questions/ee/2018/PC-EE503')),
        'the log-in page forgets which paper was open',
      )
      await p.go('/important-questions/ee/2018/NONE')
      await p.see('There is no such paper.')
      await p.go('/important-questions/none')
      await p.see('There is no such stream.')
    },
  ],
  [
    'visitor finds the syllabus and questions of another university',
    visitor,
    async (p) => {
      await p.go('/important-questions')
      await p.page.getByRole('navigation', { name: 'Universities' }).waitFor()
      await p.link('University of Calcutta')
      await p.audit('streams-calcutta')
      await p.page.locator('a[href="/important-questions/cu-geography-ba"]').click()
      await p.heading('Geography: syllabus and questions')
      await p.see('B.A. (Honours) in Geography, University of Calcutta')
      await p.see(/Only the major papers are listed/)
      await p.go('/important-questions/cu-philosophy')
      await p.audit('course-calcutta')
      await p.page.getByRole('link', { name: /Fundamentals of Philosophy/ }).click()
      await p.heading('Fundamentals of Philosophy')
      await p.heading('Syllabus')
      await p.page.locator('summary', { hasText: 'Epistemology' }).click()
      await p.see('Conditions of propositional knowledge')
      await p.see(/has not been compared with the original by an administrator yet/)
      await p.heading('The written examination')
      await p.see('75 marks')
      await p.heading('Long questions')
      check(!(await p.page.getByText('Group C').count()), 'the marks of MAKAUT are shown')
      await p.audit('paper-calcutta')
      // A code with a slash, and a paper that the official document only names.
      const [slash] = await d.setup<{ slug: string; code: string; name: string }>(
        `select p.slug, s.code, s.name from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
         join programmes p on p.id = v.programme_id where s.code like '%T/P' and v.from_year = 2023 order by 1, 2 limit 1`,
      )
      await p.go(`/important-questions/${slash!.slug}/2023/${slash!.code.replace('/', '-')}`)
      await p.heading(slash!.name)
      await p.see(new RegExp(slash!.code))
      const [bare] = await d.setup<{ slug: string; code: string; year: number }>(
        `select p.slug, s.code, v.from_year as year from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
         join programmes p on p.id = v.programme_id where not exists (select 1 from units where subject_id = s.id)
           and not exists (select 1 from subject_question_sets where subject_id = s.id) order by 1, 2 limit 1`,
      )
      await p.go(
        `/important-questions/${bare!.slug}/${bare!.year}/${bare!.code.replace(/[/.]/g, '-')}`,
      )
      await p.see('No questions yet')
      await p.see(/The units of this paper have not been added/)
      await p.audit('paper-bare')
    },
  ],
  [
    'papers are finished pages for slow phones and search engines',
    visitor,
    async (p) => {
      const text = async (path: string) => (await fetch(base + path)).text()
      const canonical = (html: string) =>
        /rel="canonical" href="https:\/\/[^/]+([^"]*)"/.exec(html)?.[1]
      const homes = [...(await text('/sitemap.xml')).matchAll(/<loc>https:\/\/[^/]+(.*?)<\/loc>/g)]
        .map(([, path]) => path!)
        .filter((path) => path.split('/').length === 5)
      const ready: { path: string; html: string }[] = []
      // Some from the whole list, so that every university is part of it.
      const some = homes.filter((_, i) => i % Math.floor(homes.length / 150) === 0).slice(0, 150)
      for (const path of some) ready.push({ path, html: await text(path) })
      check(
        ['cu-', 'ku-', 'wbsu-', 'bku-', 'hs-'].every((start) =>
          some.some((path) => path.includes(`/${start}`)),
        ),
        'a university has no finished papers',
      )
      const wrong: string[] = []
      for (const { path, html } of ready) {
        const saved = /id="page-data">(.*?)<\/script>/s.exec(html)?.[1] ?? '{}'
        const known = JSON.parse(saved).queries?.[0]
        const [, , stream, year, code] = path.split('/')
        const [now] = await d.as<{ paper: unknown }>(
          null,
          'select exam_paper($1, $2, $3) as paper',
          [stream, Number(year), decodeURIComponent(code!)],
        )
        const isSame = known && isDeepStrictEqual(known.state.data, now!.paper)
        if (!isSame || canonical(html) !== path) wrong.push(path)
      }
      check(ready.length === 150, `there are ${ready.length} papers to compare`)
      check(!wrong.length, `these papers are not what the database holds: ${wrong.join(' ')}`)

      // The same paper under another stream has its own title, and names its home address.
      const other = await text('/important-questions/ee/2018/PC-EE503')
      check(
        /<title>[^<]+\(PC-EE503\): important questions for EE/.test(other),
        'a paper has no title',
      )
      check(
        homes.includes(canonical(other) ?? ''),
        'a paper names a home that is not in the sitemap',
      )

      // React must take over the page that is there, with maths and with marks from earlier.
      const maths = ready.find(({ html }) => html.includes('class="katex"'))!
      await p.page.addInitScript(() =>
        addEventListener('DOMContentLoaded', () =>
          Object.assign(window, { first: document.querySelector('.katex') }),
        ),
      )
      for (const round of [1, 2]) {
        await p.go(maths.path)
        const mark = p.page.getByRole('button', {
          name: round === 1 ? 'Mark as revised' : 'Revised',
        })
        await mark.first().waitFor()
        await p.page.waitForLoadState('networkidle')
        const kept = await p.page.evaluate(
          () => (window as { first?: Element }).first === document.querySelector('.katex'),
        )
        check(kept, 'the finished paper was thrown away and drawn again')
        if (round === 1) await mark.first().click()
      }
      await p.audit('paper-finished')
    },
  ],
  [
    'visitor looks up a university',
    visitor,
    async (p) => {
      await p.go('/')
      await p.link('Universities')
      await p.heading('Universities of West Bengal')
      await p.see('62 universities')
      await p.audit('universities')
      await p.fill('Find a university', 'burdwan')
      await p.page.getByRole('link', { name: /^The University of Burdwan/ }).click()
      await p.heading('The University of Burdwan')
      await p.see('Checked against the official source.')
      await p.page.getByLabel(/^Find one of \d+ colleges$/).fill('bankura')
      await p.audit('university')
      const answer = await fetch(`${base}/universities/university-of-burdwan`)
      check(
        (await answer.text()).includes('<h1>The University of Burdwan</h1>'),
        'the finished page has no heading',
      )
    },
  ],
  [
    'student registers and sets up a profile',
    student,
    async (p) => {
      await register(p, 'rina@example.test')
      await p.audit('onboarding')
      await p.find('University', 'makaut', 'Maulana Abul Kalam Azad University')
      await p.find('College', 'asansol engineering', 'Asansol Engineering College')
      await p.find('Course', 'machine learning', 'B.Tech in Computer Science')
      await p.pick('Admission year', '2025')
      await p.pick('Current semester', '3')
      // The compulsory papers of the semester are ticked already.
      const paper = (code: string) => p.page.getByLabel(new RegExp(code)).first()
      await paper('PCC-CS301').waitFor()
      check(await paper('PCC-CS301').isChecked(), 'the papers of the semester are not ticked')
      await p.see('Papers of other semesters')
      await p.audit('onboarding-papers')
      await p.page.getByText('Papers of other semesters').click()
      for (const code of ['PCC-CS401', 'PCC-CS404']) await p.tick(new RegExp(code))
      await p.tick(/I am 18 or over/)
      await p.click('Start learning')
      await p.heading('Welcome, Rina')
      await p.heading('Your next step')
      await p.audit('dashboard-new')
    },
  ],
  [
    'student of another university registers, and the tutor helps without a syllabus',
    guest,
    async (p) => {
      await register(p, 'sumana@example.test')
      await p.find('University', 'calcutta', 'University of Calcutta')
      await p.find('College', 'asutosh', 'Asutosh College')
      // The courses that the national directory lists for this college come first.
      await p.page.getByRole('combobox', { name: 'Course', exact: true }).click()
      await p.see('Listed for your college')
      await p.find('Course', 'bengali honours', 'B.A. (Honours) in Bengali')
      await p.see('The official syllabus of this course is not in ShikkhaSetu yet.')
      await p.audit('onboarding-no-syllabus')
      await p.tick(/I am 18 or over/)
      await p.click('Start learning')
      await p.heading('Welcome, Sumana')
      await p.audit('dashboard-no-syllabus')
      await p.go('/app/subjects')
      await p.see(
        /no official syllabus for B\.A\. \(Honours\) in Bengali at University of Calcutta/,
      )
      await p.see('No subjects yet')
      await p.fill('Name of the subject', 'Modern Bengali poetry')
      await p.click('Add')
      await p.page.getByRole('link', { name: /^Modern Bengali poetry/ }).waitFor()
      await p.audit('subjects-no-syllabus')
      await p.page.getByRole('link', { name: /^Modern Bengali poetry/ }).click()
      await p.see('You added this subject yourself')
      await p.audit('subject-own')
      await p.link('Practise')
      await p.fill('Topic (optional)', 'Jibanananda Das')
      await p.click('Write questions with AI')
      await p.heading('Practice: Jibanananda Das')
      await p.go('/app/tutor')
      await p.fill('Your question', 'What is a sonnet?')
      await p.click('Send')
      await p.see('test answer')
      await p.see('From general knowledge, without an official source.')
      const { system } = ai.requests.at(-1)!
      check(system.includes('at University of Calcutta'), 'the tutor does not know the university')
      check(system.includes('does not have the syllabus'), 'the tutor is not told what is missing')

      // The year of admission decides the syllabus, and the student is told why.
      await p.go('/app/profile')
      await p.find('University', 'makaut', 'Maulana Abul Kalam Azad University')
      await p.find('College', 'not in the list', 'My college is not in the list')
      await p.fill('Name of your college', 'A new college')
      await p.find('Course', 'civil engineering', 'B.Tech in Civil Engineering')
      await p.pick('Admission year', '2025')
      await p.click('Save changes')
      await p.see('You were admitted in 2025, and this syllabus is for students admitted')
      await p.audit('profile')
    },
  ],
  [
    'student of Calcutta University gets the syllabus of their own batch',
    chemist,
    async (p) => {
      await register(p, 'mou@example.test')
      await p.find('University', 'calcutta', 'University of Calcutta')
      await p.find('College', 'asutosh', 'Asutosh College')
      await p.find('Course', 'chemistry honours', 'B.Sc. (Honours) in Chemistry')
      await p.pick('Admission year', '2024')
      await p.see(/students admitted/)
      await p.audit('onboarding-calcutta')
      await p.tick(/I am 18 or over/)
      await p.click('Start learning')
      await p.heading('Welcome, Mou')
      await p.go('/app/important-questions')
      await p.heading('Your papers')
      await p.audit('papers-calcutta')
    },
  ],
  [
    'student asks the tutor',
    student,
    async (p) => {
      await p.go('/app/tutor')
      await p.audit('tutor-start')
      await p.fill('Your question', 'Explain how binary search works')
      await p.page.keyboard.press('Enter')
      await p.see('test answer')
      await p.see('The answer is ready.')
      await p.click('Report a problem')
      await p.fill('What is wrong?', 'The example is incorrect')
      await p.click('Send report')
      await p.see('Reported. Thank you.')
      await p.fill('Your question', 'ধন্যবাদ, binary search আবার বোঝাও')
      await p.click('Send')
      await p.page.getByText('test answer').nth(1).waitFor()
      await p.audit('tutor')
      await p.page.reload()
      await p.page.getByText('test answer').nth(1).waitFor()
    },
  ],
  [
    'student finds the way with the quick menu and on a phone',
    student,
    async (p) => {
      const at = (path: string) => p.page.waitForURL(base + path)
      await p.go('/app')
      await p.heading('Welcome, Rina')
      await p.page.keyboard.press('Control+k')
      const search = p.page.getByRole('combobox', { name: 'Search or jump to' })
      await search.fill('prog')
      await p.page.keyboard.press('Enter')
      await at('/app/progress')
      await p.page.keyboard.press('Control+k')
      await search.fill('What is a queue?')
      await p.page.getByRole('option', { name: /^Ask the tutor/ }).click()
      await p.see('test answer')
      await p.go('/app')
      await p.page.setViewportSize({ width: 390, height: 844 })
      const bar = p.page.getByRole('navigation', { name: 'Quick access' })
      await bar.getByRole('link', { name: 'Practice' }).click()
      await at('/app/practice')
      // The bar shows which page is open.
      await bar.locator('a[aria-current=page]', { hasText: 'Practice' }).waitFor()
      await p.click('Open menu')
      await p.link('History')
      await at('/app/history')
      await p.page.getByRole('button', { name: 'Open menu' }).waitFor()
      check(!(await p.page.getByRole('link', { name: 'Subjects' }).isVisible()), 'the menu is open')
      await p.page.setViewportSize({ width: 1280, height: 850 })
    },
  ],
  [
    'the question bank helps while the AI is down, and the AI answers after all',
    student,
    async (p) => {
      ai.settings.fail = true
      await p.go('/app/tutor')
      await p.fill('Your question', 'How does a binary search tree insert a key?')
      await p.click('Send')
      await p.see(/This is what our question bank has on your question/)
      await p.see(/The full answer follows here by itself/)
      ai.settings.fail = false
      check(!(await p.page.getByRole('alert').count()), 'an error shows although the bank helped')
      await p.audit('tutor-library')
      // The page asks again by itself, and the full answer takes the place of the first one.
      await p.page.getByText('test answer').waitFor({ timeout: 40_000 })
      // The first reply stays above the new answer until that is complete and saved.
      await p.page.getByText('From the question bank').waitFor({ state: 'detached' })
    },
  ],
  [
    'student reads a full answer to an important question',
    student,
    async (p) => {
      await p.link('Important questions')
      await p.heading('Your papers')
      await p.audit('my-papers')
      await p.page
        .getByRole('link', { name: /PCC-CS301/ })
        .first()
        .click()
      await p.heading('Data Structure & Algorithms')
      check(p.page.url().includes('/app/important-questions/'), 'the page left the app')
      await p.pick('Show', '15')
      await p.tick('Show all answers')
      await p.click('Full answer')
      await p.see('Nobody has checked it.')
      await p.see('test answer')
      const asked = ai.requests.length
      await p.audit('full-answer')
      await p.page.reload()
      await p.pick('Show', '15')
      await p.tick('Show all answers')
      await p.click('Full answer')
      await p.see('test answer')
      check(ai.requests.length === asked, 'the AI wrote a saved answer again')
      await p.click('Report a problem')
      await p.fill('What is wrong?', 'The second point is wrong')
      await p.click('Send report')
      await p.see('Reported. Thank you.')
      await p.link('Ask the tutor')
      await p.page.waitForURL(/\/app\/tutor/)
      await p.page.waitForFunction(
        () =>
          document.querySelector('textarea')?.value.startsWith('Help me understand this 15-mark') ||
          document.body.innerText.includes('Help me understand this 15-mark'),
      )
    },
  ],
  [
    'student uses Snap & Learn',
    student,
    async (p) => {
      await p.go('/app/snap')
      await p.page.locator('input[type=file]').setInputFiles({
        name: 'question.png',
        mimeType: 'image/png',
        buffer: await p.page.screenshot(),
      })
      await p.click('Read the text')
      await p.see('These parts were unclear:')
      await p.audit('snap')
      await p.fill('Question text', 'Find the time complexity of binary search with $n$ items.')
      await p.click('Get a hint')
      await p.see('test answer')
    },
  ],
  [
    'student practises and gets marks',
    student,
    async (p) => {
      await p.go('/app/practice')
      await p.click('Start')
      await p.page.getByRole('alert').first().waitFor() // The bank is still empty.
      await p.tick('Short answer')
      await p.click('Write questions with AI')
      await p.heading(/./)
      await p.page.waitForURL(/\/app\/attempt\//)
      await p.page.getByLabel('Fixed text').first().check()
      await p.page.getByLabel('Your answer').first().fill('Fixed text')
      await p.audit('quiz')
      await p.click('Submit answers')
      await p.see(/You have not answered/)
      await p.click('Submit answers')
      await p.see(/\d+(\.\d+)? out of \d+/)
      await p.audit('result')
      await p.go('/app/progress')
      await p.see(/out of|%/)
      await p.audit('progress')
      await p.go('/app/quizzes')
      await p.audit('quizzes')
      await p.go('/app/history')
      await p.see('Explain how binary search works')
      await p.audit('history')
      await p.go('/app')
      await p.heading('Continue learning')
      await p.audit('dashboard')
    },
  ],
  [
    'student adds question papers and reads the analysis',
    student,
    async (p) => {
      await p.go('/app/papers')
      await p.heading(/^PYQ Analysis/)
      await p.audit('papers-start')
      await p.link('Add papers')
      await p.heading('Add question papers')
      // Two real PDF files with text, and one photo that the AI has to read.
      const paper = await p.page.context().newPage()
      const pdf = async (text: string) => {
        await paper.setContent(`<pre style="font: 14px serif; white-space: pre-wrap">${text}</pre>`)
        return paper.pdf({ format: 'A4' })
      }
      const files = [
        { name: 'DSA 2023.pdf', mimeType: 'application/pdf', buffer: await pdf(makautPaper) },
        {
          name: 'DSA 2024.pdf',
          mimeType: 'application/pdf',
          buffer: await pdf(makautPaper.replace('2023-24', '2024-25').replace('radix', 'heap')),
        },
        { name: 'photo.png', mimeType: 'image/png', buffer: await paper.screenshot() },
      ]
      await paper.close()
      await p.page.locator('input[type=file]').setInputFiles(files)
      const years = p.page.getByLabel('Year', { exact: true })
      // The program that reads PDFs has to load and start first, which is slow on a busy computer.
      await years.nth(2).waitFor({ timeout: 45_000 })
      await years.nth(2).fill('2022')
      check((await years.first().inputValue()) === '2023', 'the year of a file name is not used')
      await p.choose('Subject', 'Data Structure')
      await p.audit('papers-add')
      await p.click('Add 3 papers')
      await p.heading('Your reports')
      await p.page.waitForFunction(
        () => document.body.innerText.split('\n').filter((line) => line === 'Ready').length === 3,
        null,
        { timeout: 60_000 },
      )
      await p.audit('papers')
      await p.page.getByRole('link', { name: /Data Structure.*3 papers/s }).click()
      await p.see('Frequently repeated')
      await p.see(/Asked in all 3 papers|in 3 of 3 papers|3 papers/)
      await p.audit('papers-report')
      await p.click('Save')
      await p.page.getByRole('button', { name: 'Saved', exact: true }).first().waitFor()
      await p.click('Mark as finished')
      await p.page.getByRole('button', { name: 'Finished', exact: true }).first().waitFor()
      await p.pick('Show', 'saved')
      await p.heading('Saved by me: 1')
      for (const [link, heading] of [
        ['Topics and units', 'What to revise first'],
        ['Marks and pattern', 'How each paper was built'],
        ['Papers', 'Papers in this report'],
      ] as const) {
        await p.page
          .getByRole('navigation', { name: 'Parts of the report' })
          .getByText(link, { exact: true })
          .click()
        await p.heading(heading)
        await p.audit(`papers-${link.toLowerCase().replaceAll(' ', '-')}`)
      }
      await p.page.getByLabel(/2022/).first().uncheck()
      await p.see(/from 2 papers/)
    },
  ],
  [
    'student practises with questions of earlier examinations',
    student,
    async (p) => {
      await p.page
        .getByRole('navigation', { name: 'Parts of the report' })
        .getByText('Questions', { exact: true })
        .click()
      await p.click('Start the mock paper')
      await p.page.waitForURL(/\/app\/attempt\//)
      await p.see(/^202[234], question/)
      await p.page.getByLabel('Your answer').first().fill('Fixed text')
      await p.audit('papers-mock')
      await p.click('Submit answers')
      await p.see(/You have not answered/)
      await p.click('Submit answers')
      await p.see(/\d+(\.\d+)? out of \d+/)
      await p.see('The paper has no model answer')
      await p.audit('papers-result')
    },
  ],
  [
    'student corrects a paper and offers it to others',
    student,
    async (p) => {
      await p.go('/app/papers')
      await p.page.getByRole('link', { name: /2023.*Private/s }).click()
      await p.heading(/, 2023$/)
      await p.page
        .getByRole('button', { name: /^Correct question/ })
        .first()
        .click()
      await p.fill('Topic', 'Stacks')
      await p.fill('Question, in the words of the paper', 'Define a stack in one sentence.')
      await p.audit('paper-edit')
      await p.click('Save')
      await p.see('Define a stack in one sentence.')
      await p.page.getByText('Page 1', { exact: true }).click()
      await p.page.getByRole('img', { name: 'Page 1 of the paper' }).waitFor()
      await p.audit('paper')
      await p.confirm('Ask to share it', 'Ask to share')
      await p.see('Waiting for a review')
    },
  ],
  [
    'student cannot open other areas',
    student,
    async (p) => {
      for (const path of ['/teach', '/admin/users']) {
        await p.go(path)
        await p.heading('You do not have access to this page')
      }
    },
  ],
  [
    'teacher registers and applies',
    teacher,
    async (p) => {
      await register(p, 'arun@example.test')
      await p.tick('Teach')
      await p.fill('Institution', 'Test Engineering College')
      await p.fill('Subjects you teach', 'Data structures')
      await p.audit('onboarding-teacher')

      await p.tick(/I am 18 or over/)
      await p.click('Apply as a teacher')
      await p.link('your profile')
      await p.see(/waiting for an administrator/)
      await p.audit('profile')
    },
  ],
  [
    'owner gets the role from the server, approves the teacher and verifies the syllabus',
    admin,
    async (p) => {
      const google = p.page.getByRole('button', { name: 'Continue with Google' })
      await p.go('/login')
      await p.heading('Log in')
      await p.page.waitForLoadState('networkidle')
      check(!(await google.count()), 'Google sign-in is offered before it is set up')
      api.enableGoogle()
      await p.go('/admin')
      await p.heading('Log in')
      await google.waitFor()
      await p.audit('login')
      await p.fill('Email', 'admin@example.test')
      await p.fill('Password', 'wrong-password')
      await p.click('Log in')
      await p.page.getByRole('alert').first().waitFor()
      await logIn(p, 'admin@example.test')
      // The password alone does not open the admin area.
      await p.heading('Protect your account first')
      await p.link('Set up two-step verification')
      await p.click('Set up two-step verification')
      const secret = await p.page.locator('code').innerText()
      await p.audit('two-step')
      await p.fill('Six-digit code', '000000')
      await p.click('Turn on')
      await p.see('That code is not right')
      await p.fill('Six-digit code', totpCode(secret))
      await p.click('Turn on')
      await p.see(/Logging in needs your password and a code/)
      await p.click('Log out')
      await p.heading('Log in')
      await logIn(p, 'admin@example.test')
      await p.heading('Enter your code')
      await p.audit('login-code')
      // Skipping the step by opening another page does not work either.
      await p.go('/app')
      await p.heading('Enter your code')
      await p.fill('Six-digit code', totpCode(secret))
      await p.click('Continue')
      await p.heading('Welcome, Admin')
      await p.go('/admin')
      await p.heading('Control panel')
      await p.see('Teacher applications to review')
      await p.audit('admin')
      await p.link('Teacher applications')
      await p.see('Arun Sen')
      await p.audit('admin-teachers')
      await p.click('Approve')
      await p.see('Nothing here')
      await p.link('Academic structure')
      await p.page.getByRole('link', { name: /Maulana/ }).click()
      await p.heading('Colleges')
      await p.page
        .getByLabel(/^Find one of \d+$/)
        .first()
        .fill('artificial machine b.tech')
      await p.page.getByRole('link', { name: /\(Artificial Intelligence and Machine/ }).click()
      await p.see('Not verified')
      await p.page.reload()
      await p.see('Not verified')
      await p.page.goBack()
      await p.heading('Colleges')
      await p.page.goForward()
      await p.see('Not verified')
      await p.audit('admin-academic')
      // How the written examinations are built comes from an official document.
      const version = p.page.getByRole('listitem').filter({ hasText: 'AICTE model curriculum' })
      await version.first().getByRole('button', { name: 'Edit', exact: true }).click()
      await p.tick(/^An official document describes the written examinations/)
      await p.fill('Full marks', '70')
      await p.fill('Time in minutes', '180')
      await p.fill('Address of the document', 'https://makautwb.ac.in/test-regulations.pdf')
      const groups = [
        ['Group A', '1', '10', '10'],
        ['Group B', '5', '5', '3'],
        ['Group C', '15', '5', '3'],
      ] as const
      for (const [i, group] of groups.entries()) {
        if (i) await p.click('Add a group')
        for (const [n, label] of ['Group', 'Marks each', 'Asked', 'To answer'].entries())
          await p.page.getByLabel(label, { exact: true }).nth(i).fill(group[n]!)
        if (!i) await p.see('The groups add up to 10 marks, not 70.')
      }
      check(!(await p.page.getByText(/^The groups add up/).count()), 'the groups do not add up')
      await p.audit('admin-pattern')
      await p.click('Save')
      await p.see(/, with an examination pattern$/)
      await p.confirm('Mark as verified', 'Yes, mark as verified')
      await p.page.getByText('Verified', { exact: true }).waitFor()
    },
  ],
  [
    'admin imports a syllabus from a file and undoes it',
    admin,
    async (p) => {
      await p.go('/admin/academic')
      await p.link('Import or export')
      await p.heading('Import and export')
      // What was exported can be corrected and brought in again. Here nothing was corrected.
      await p.pick('What to export', 'universities')
      const exported = await saved(p, 'Download as CSV')
      await p.see('The file has 62 records.')
      check(/^name,short_name,.*verification,source_url\r\n/.test(exported), 'wrong columns')
      await p.pick('What the file contains', 'universities')
      await p.page.getByLabel('CSV or JSON file').setInputFiles({
        name: 'universities.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(exported),
      })
      await p.fill('Name of the source', 'Our own export')
      await p.fill('Official address of the source', 'https://www.ugc.gov.in/')
      await p.click('Check the file')
      await p.see('There is nothing to add or change.')
      await p.link('Import and export')
      await p.heading('Import and export')
      await p.pick('What the file contains', 'syllabi')
      const file = (label: string) =>
        p.page.getByLabel('CSV or JSON file').setInputFiles({
          name: 'syllabi.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(
            `university,degree,branch,label,from_year\nCU,B.A. (Honours),Bengali,${label},2023\nNo such one,B.A.,,Wrong,2023\n`,
          ),
        })
      await file('Curriculum of 2023')
      await p.fill('Name of the source', 'Test regulations, 2023')
      await p.fill('Official address of the source', 'https://www.caluniv.ac.in/test.pdf')
      await p.audit('admin-imports')
      await p.click('Check the file')
      await p.see('Nothing has been changed yet.')
      await p.page.getByText('Will be added', { exact: true }).waitFor()
      await p.see('Problem, left out')
      await p.audit('admin-import')
      const versions = () =>
        d.setup(`select 1 from syllabus_versions where label = 'Curriculum of 2023'`)
      check(!(await versions()).length, 'the import changed something before it was carried out')
      await p.confirm('Carry out this import', 'Yes, carry it out')
      await p.see(/^Carried out on/)
      check((await versions()).length === 1, 'the imported syllabus is missing')
      await p.confirm('Undo this import', 'Undo it')
      await p.see(/^This import was undone on/)
      check(!(await versions()).length, 'the undone syllabus is still there')
      await p.go('/admin')
    },
  ],
  [
    'admin approves questions, imports a dataset and adds a document',
    admin,
    async (p) => {
      await p.link('Question bank')
      // Without a chosen subject, the page lists the subjects that have something to check.
      await p.heading('Drafts to check')
      await p.audit('admin-bank')
      await p.page.getByRole('button', { name: /^Data Structure & Algorithms/ }).click()
      await p.click('Review and edit')
      await p.tick(/bank/)
      await p.audit('admin-questions')
      await p.click('Save question')
      await p.page.getByRole('button', { name: 'Save question' }).waitFor({ state: 'detached' })
      await p.click('Import a dataset')
      await p.page.getByLabel('CSV file').setInputFiles({
        name: 'set.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(
          'type,question,option_a,option_b,correct\nmcq,"Is a stack ""last in, first out""?",Yes,No,a\nmcq,Broken?,Yes,No,z\n',
        ),
      })
      await p.fill('Source', 'Example set')
      await p.fill('Licence', 'CC0')
      await p.click('Import')
      await p.see('1 new draft added.')
      await p.see(/Line 3/)
      await p.pick('Show', 'bank')
      const bank = await saved(p, 'Download as CSV')
      await p.see(/^The file has 1 question with its answer/)
      check(/^type,topic,.*\r\n(mcq|short|long|code),/.test(bank), 'the question file is empty')

      await p.link('Documents')
      await p.click('Add a document')
      await p.page.getByLabel('File', { exact: true }).setInputFiles({
        name: 'notes.md',
        mimeType: 'text/markdown',
        buffer: Buffer.from(
          '# Binary search\n\n' + 'Binary search halves the sorted range each step. '.repeat(40),
        ),
      })
      await p.fill('Title', 'Binary search notes')
      await p.pick('Kind of source', 'open_resource')
      await p.choose('Stream', 'CSE (AI & ML)')
      await p.choose('Subject', 'PCC-CS301')
      await p.fill('Source', 'Test author')
      await p.fill('Licence or permission', 'CC BY 4.0')
      await p.tick(/We have the right/)
      await p.audit('admin-upload')
      await p.click('Upload and process')
      await p.heading('Binary search notes')
      await p.see('Waiting for review')
      await p.click('Approve')
      await p.click('Withdraw approval')
      await p.click('Approve')
      await p.page.getByRole('button', { name: 'Withdraw approval' }).waitFor()
      await p.audit('admin-document')
    },
  ],
  [
    'admin corrects important questions and marks them as checked',
    admin,
    async (p) => {
      await p.link('Important questions')
      await p.heading('Important questions')
      await p.audit('admin-sets')
      await p.fill('Topic', 'data struc')
      await p.click('Search')
      await p.page
        .getByRole('main')
        .getByRole('link', { name: /^Data structures/ })
        .click()
      await p.heading(/^Data structures/)
      await p.see('Not checked')
      await p.heading('Answers written by the AI')
      await p.audit('admin-set')
      await p.click('Edit')
      await p.fill('Answer', 'A corrected answer')
      await p.click('Save')
      await p.see('A corrected answer')
      await p.click('Add a question')
      await p.fill('Topic', 'Stacks')
      await p.fill('Question', 'Which operation adds an item to a stack?')
      await p.fill('Answer', 'Push')
      await p.audit('admin-set-form')
      await p.click('Save')
      await p.see('Which operation adds an item to a stack?')
      await p.confirm('Mark as checked', 'Yes, mark as checked')
      await p.page.getByText('Checked', { exact: true }).waitFor()
      await p.page.getByText(/^Used in \d+ papers$/).click()
      await p.choose('Stream', 'Mechanical Engineering')
      await p.choose('Subject', 'Strength of Materials')
      await p.click('Add to this paper')
      const added = p.page.getByRole('button', { name: /^Remove from Strength of Materials/ })
      await added.click()
      await added.waitFor({ state: 'detached' })
    },
  ],
  [
    'admin checks AI settings, usage, reports, users and logs',
    admin,
    async (p) => {
      await p.link('AI settings and budget')
      await p.fill('Requests per person per day', '45')
      await p.click('Save limits')
      await p.see(/Limits saved/)
      await p.click('Test the everyday model')
      await p.see(/It works\. The reply took/)
      await p.audit('admin-ai')
      await p.confirm('Use OpenAI', 'Change the models')
      await p.see(/The models were changed/)
      await p.see('gpt-6-luna')
      await p.confirm('Use Groq', 'Change the models')
      await p.see('gte-small')
      // The stand-in for the search model gives lower numbers than the real one.
      await p.page.getByText('Change the search model').click()
      await p.fill('Least similarity', '0.3')
      await p.click('Save search model')
      await p.page.waitForFunction(() => document.body.innerText.includes('Saved.'))
      await p.link('AI usage')
      await p.heading('By model and purpose')
      await p.audit('admin-usage')
      await p.link('Reports')
      await p.see('The example is incorrect')
      await p.audit('admin-reports')
      await p.link('Open the question')
      await p.page.waitForURL(/\/admin\/important-questions\/[0-9a-f-]+#/)
      await p.page.goBack()
      await p.link('Reports')
      for (let left = 1; left >= 0; left--) {
        await p.page.getByLabel('What was done').first().fill('Corrected')
        await p.click('Mark as resolved')
        await p.page.waitForFunction(
          (count) => document.querySelectorAll('[name=resolution]').length === count,
          left,
        )
      }
      await p.see('No open reports')
    },
  ],
  [
    'admin looks after accounts',
    admin,
    async (p) => {
      await p.link('Users and roles')
      await p.pick('Role', 'teacher')
      await p.see('1 account')
      await p.see('arun@example.test')
      await p.pick('Role', '')
      await p.fill('Name or email', 'rina')
      await p.click('Search')
      await p.see('1 account')
      await p.audit('admin-users')
      await p.page.getByRole('link', { name: /rina@example\.test/ }).click()
      await p.heading('Rina Das')
      await p.audit('admin-user')
      // The AI can be switched off for one person.
      await p.fill('Own limit for this person', '0')
      await p.click('Save limit')
      await p.see('The AI is switched off for this person.')
      await student.go('/app/practice')
      await student.see(/You have used your 0 AI requests|switched off/)
      await p.click('Use the ordinary limit')
      await p.see('The ordinary limit applies again.')
      await p.confirm('Make teacher', 'Give role')
      await p.see('Rina Das is now a teacher.')
      await p.confirm('Remove teacher', 'Remove role')
      await p.see('The role was removed.')
      await p.confirm('Suspend', 'Suspend')
      await p.see('The account was suspended.')
      await student.go('/app')
      // Suspending ends every session, and logging in again does not help.
      await student.page.getByRole('heading', { level: 1 }).waitFor()
      check(
        !(await student.page.getByText('Welcome, Rina').count()),
        'a suspended person still sees the dashboard',
      )
      await p.confirm('Reactivate', 'Reactivate')
      await p.see('The account is active again.')
      await p.confirm('Log out all devices', 'Log out all devices')
      await p.see(/Logged out on|was not logged in/)
      check(
        await p.page.getByRole('button', { name: 'Delete account' }).isDisabled(),
        'an account can be deleted without typing its address',
      )
      await p.see('Suspended an account')
      // The student's browser learns about it with the next page, and comes back afterwards.
      await student.go('/app/tutor')
      await student.heading('Log in')
      await logIn(student, 'rina@example.test')
      await student.page.waitForURL(/\/app\/tutor/)
      // Someone who should not be here is deleted.
      await d.createUser('Spam')
      await p.go('/admin/users?find=spam')
      await p.page.getByRole('link', { name: /spam@example\.test/ }).click()
      await p.fill('Type the email address to confirm', 'spam@example.test')
      await p.click('Delete account')
      await p.see('The account spam@example.test was deleted.')
      const left = await d.setup(`select 1 from auth.users where email = 'spam@example.test'`)
      check(!left.length, 'the deleted account still exists')
    },
  ],
  [
    'reviewer corrects a question and sees nothing else',
    reviewer,
    async (p) => {
      await d.createUser('Mita', ['reviewer'])
      await d.setup(
        `update auth.users set encrypted_password = ${hash('$1')} where email = 'mita@example.test'`,
        [password],
      )
      await p.go('/admin')
      await logIn(p, 'mita@example.test')
      await p.heading('Protect your account first')
      await p.link('Set up two-step verification')
      await p.click('Set up two-step verification')
      await p.fill('Six-digit code', totpCode(await p.page.locator('code').innerText()))
      await p.click('Turn on')
      await p.see(/Logging in needs your password and a code/)
      await p.go('/admin')
      await p.heading('Review')
      check(!(await p.page.getByRole('link', { name: 'Users and roles' }).count()), 'users shown')
      await p.audit('review')
      for (const path of ['/admin/users', '/admin/settings', '/admin/ai']) {
        await p.go(path)
        await p.heading('You do not have access to this page')
      }
      await p.go('/admin/important-questions')
      await p.page.getByRole('main').getByRole('listitem').getByRole('link').first().click()
      await p.click('Edit')
      await p.fill('Topic', 'Corrected topic')
      await p.click('Save')
      await p.see('Corrected topic')
      check(!(await p.page.getByRole('button', { name: 'Delete' }).count()), 'delete is offered')
    },
  ],
  [
    'reviewer shares a question paper with everyone',
    reviewer,
    async (p) => {
      await p.go('/admin/papers')
      await p.page.getByRole('link', { name: /Data Structure.*2023/s }).click()
      await p.see('Compare the questions with the pages')
      await p.page.getByText('Page 1', { exact: true }).click()
      await p.page.getByRole('img', { name: 'Page 1 of the paper' }).waitFor()
      await p.audit('admin-paper')
      await p.click('Approve and share')
      await p.page.getByText('Shared', { exact: true }).waitFor()
      await p.link('Question papers')
      await p.heading('Question papers')
      await p.see('No paper is waiting for a review')
      await p.link('Shared')
      await p.see(/Data Structure/)
      await p.audit('admin-papers')
    },
  ],
  [
    'admin adds an official page and collects its notices',
    admin,
    async (p) => {
      const today = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' })
      const row = (title: string, file: string) =>
        `<li><a href="/files/${file}.pdf">${title}</a> ${today}</li>`
      api.websites.pages['https://makautwb.ac.in/for-students'] = `<ul>${[
        row('Schedule of the odd semester examination for B.Tech', 'schedule'),
        row('Last date of the examination form fill-up extended', 'form'),
        row('Tender for new furniture', 'tender'),
      ].join('')}</ul>`
      await p.go('/admin/news')
      await p.see('No notice is waiting for a review')
      await p.link('Official pages')
      await p.page.getByText('Add an official page', { exact: true }).click()
      await p.find('University', 'maulana', 'Maulana Abul Kalam')
      await p.fill('Name of the page', 'Notices for the journey')
      // Addresses inside a network are never asked.
      await p.fill('Address', 'https://192.168.1.10/for-students')
      await p.click('Try this page')
      await p.page.getByRole('alert').first().waitFor()
      check(!api.websites.requests.length, 'an address inside a network was asked')
      await p.fill('Address', 'https://makautwb.ac.in/for-students')
      await p.click('Try this page')
      await p.see(/links found\. The first ones:/)
      await p.audit('admin-source')
      await p.click('Add this page')
      await p.see('The page was added.')
      await p.fill('Find a page', 'for the journey')
      await p.page.getByText('Notices for the journey. Never read so far.').click()
      await p.click('Read it now')
      await p.see('2 new notices for the review.')
      await p.see(/^2 new notices among/)
      await p.audit('admin-sources')
    },
  ],
  [
    'reviewer compares the notices with their originals',
    reviewer,
    async (p) => {
      await p.go('/admin/news/sources')
      await p.heading('You do not have access to this page')
      await p.go('/admin/news')
      await p.page.getByRole('link', { name: /^Schedule of the odd semester/ }).waitFor()
      await p.audit('admin-news')
      await p.page.getByRole('link', { name: /^Schedule of the odd semester/ }).click()
      await p.heading(/^Schedule of the odd semester/)
      await p.fill('Text of the notice', 'The theory papers begin on 12 January.')
      await p.click('Draft a summary with AI')
      await p.see(/too short for a summary/)
      await p.fill(
        'Text of the notice',
        'It is hereby notified that the theory papers of the odd semester examination for B.Tech students admitted in 2025 begin on 12 January 2027 at 10 am.',
      )
      await p.click('Draft a summary with AI')
      await p.page.waitForFunction(() =>
        [...document.querySelectorAll('textarea')].some((t) => t.value.startsWith('Test summary')),
      )
      await p.fill('First year of admission', '2025')
      await p.fill('Last year of admission', '2025')
      await p.audit('admin-notice')
      await p.click('It matches the original')
      // The next one that waits opens by itself.
      await p.heading(/^Last date of the examination form/)
      await p.click('Reject')
      await p.see('No notice is waiting for a review')
      await p.close()
    },
  ],
  [
    'student is told about a notice, saves it and chooses what to hear about',
    student,
    async (p) => {
      await p.go('/app')
      await p.heading('University news')
      await p.page.getByRole('link', { name: /^Notifications, \d+ new$/ }).click()
      await p.heading('Notifications')
      const main = p.page.getByRole('main')
      const notice = main.getByRole('link', { name: /Schedule of the odd semester/ })
      await notice.waitFor()
      await p.audit('notifications')
      await notice.click()
      await p.heading(/^Schedule of the odd semester/)
      await p.see('Verified official source')
      await p.see(/^An AI wrote this summary/)
      const original = await p.page
        .getByRole('link', { name: 'Open the original' })
        .getAttribute('href')
      check(original === 'https://makautwb.ac.in/files/schedule.pdf', `it leads to ${original}`)
      await p.audit('news-item')
      await p.page.getByRole('button', { name: /^Save “Schedule/ }).click()
      await p.page.locator('button[aria-pressed=true]').waitFor()
      await main.getByRole('link', { name: 'University news' }).click()
      await notice.waitFor()
      check(!(await p.page.getByText(/form fill-up/).count()), 'a rejected notice is shown')
      await p.audit('news')
      await p.link('Saved')
      await notice.waitFor()

      await p.link('Choose what you are told')
      await p.page.getByText('Once a day', { exact: true }).click()
      await p.page.getByLabel('Holidays', { exact: true }).uncheck()
      await p.find('University', 'kalyani', 'University of Kalyani')
      await p.click('Follow')
      await p.page.getByRole('button', { name: 'Stop following University of Kalyani' }).waitFor()
      await p.audit('notification-settings')
      await p.page.reload()
      await p.page.getByRole('button', { name: 'Stop following University of Kalyani' }).waitFor()
      check(
        !(await p.page.getByLabel('Holidays', { exact: true }).isChecked()),
        'the choice of kinds was lost',
      )

      for (const [title, kind] of [
        ['Library closed on Sunday', 'holiday'],
        ['Classes begin at 11 on Monday', 'circular'],
      ] as const) {
        await admin.go('/admin/news/new')
        await admin.find('University', 'maulana', 'Maulana Abul Kalam')
        await admin.fill('Title', title)
        await admin.pick('Kind', kind)
        await admin.click('Publish and tell the students')
        await admin.page.waitForURL((url) => !url.pathname.endsWith('/new'))
      }
      await p.go('/app/notifications')
      await p.see('News of the day')
      await p.see('Classes begin at 11 on Monday')
      check(!(await p.page.getByText(/Library closed/).count()), 'told about an unwanted kind')
      await p.click('Mark all as read')
      await p.page.getByRole('link', { name: 'Notifications', exact: true }).first().waitFor()
    },
  ],
  [
    'admin controls the whole website from the overview',
    admin,
    async (p) => {
      await p.link('Overview')
      await p.heading('Control panel')
      await p.see('The functions answer')
      await p.heading('Quick controls')
      await p.page.getByLabel('7 days', { exact: true }).check()
      const chart = p.page.getByRole('slider', { name: 'New accounts per day' })
      await chart.focus()
      await p.page.keyboard.press('Home')
      check(
        (await chart.getAttribute('aria-valuenow')) === '0',
        'the arrow keys do not move through the chart',
      )
      await p.audit('admin-overview')
      await p.turn('New accounts', 'off')
      await visitor.go('/register')
      await visitor.see('New registrations are paused right now.')
      await p.turn('New accounts', 'on')
      await visitor.page.reload()
      await visitor.page.getByRole('button', { name: 'Create account' }).waitFor()
      await p.turn('AI features', 'off')
      await student.go('/app/practice')
      await student.see(/paused by an administrator/)
      await p.turn('AI features', 'on')
      // One feature can be paused while the others keep working.
      await p.link('AI settings and budget')
      await p.turn('Reading pictures', 'off')
      await student.go('/app/snap')
      await student.see('Reading pictures is paused by an administrator right now.')
      await p.turn('Reading pictures', 'on')
      await p.link('All classes')
      await p.see('No teacher has made a class yet')
      await p.audit('admin-classes')
      await p.link('Activity log')
      await p.pick('Show', 'content')
      await p.see('Imported questions')
      await p.pick('Show', 'settings')
      await p.see('Changed the platform settings')
      await p.audit('admin-logs')
      const file = await saved(p, 'Download as CSV')
      check(file.startsWith('Time (UTC),Person,What'), 'the downloaded log has no headings')
      check(/Changed the AI settings/.test(file), 'the downloaded log misses a change')
      check(!/Imported questions/.test(file), 'the downloaded log ignores the filter')
      // The search understands the words on this page, not only the codes in the database.
      await p.fill('Find', 'suspended an acc')
      await p.see('Nothing matches')
      await p.pick('Show', '')
      await p.see('Suspended an account')
      check(!(await p.page.getByText('Imported questions').count()), 'the search finds too much')
      await p.link('Platform settings')
      await p.fill('Notice', 'Maintenance on Sunday')
      await p.audit('admin-settings')
      await p.click('Save notice')
      await p.see('Saved.')
    },
  ],
  [
    'owner closes a part of the website, then all of it, and opens it again',
    admin,
    async (p) => {
      await p.go('/admin/settings')
      await p.turn('PYQ analysis', 'off')
      await student.go('/app/papers')
      await student.see('This part of ShikkhaSetu is closed for now.')
      await student.audit('part-closed')
      const inMenu = student.page.getByRole('link', { name: 'PYQ analysis', exact: true })
      check(!(await inMenu.count()), 'the menu still leads to a closed part')
      await p.go('/app/papers')
      await p.see('This part is closed for everyone except the team.')
      await p.go('/admin/settings')
      await p.turn('PYQ analysis', 'on')

      await p.turn('Hindi', 'off')
      await student.go('/app/profile')
      const languages = student.page.getByLabel('Answers in', { exact: true })
      check(!/Hindi/.test(await languages.innerText()), 'Hindi is still offered')
      await p.turn('Hindi', 'on')
      await p.fill('Pictures kept in Snap & Learn', '80')
      await p.click('Save limits')
      await p.see('Saved.')

      await p.click('Close the website')
      await p.fill('What they read (optional)', 'We are back at 6 pm.')
      if (shots) await p.page.screenshot({ path: join(shots, 'admin-maintenance.png') })
      await p.click('Close it now')
      await p.see('The website is closed for maintenance')
      await student.go('/app/history')
      await student.heading('ShikkhaSetu is closed for a while')
      await student.see('We are back at 6 pm.')
      await student.audit('maintenance')
      await visitor.go('/register')
      await visitor.see(/so nobody can register right now\. We are back at 6 pm\./)
      // The team goes on working and sees why it is quiet.
      await p.go('/app')
      await p.heading('Welcome, Admin')
      await p.go('/admin')
      await p.click('Open the website')
      await p.page.getByRole('button', { name: 'Close the website' }).waitFor()
      await student.page.reload()
      await student.heading('History')
    },
  ],
  [
    'owner looks at the background work and the protections',
    admin,
    async (p) => {
      await d.setup(`insert into background_jobs (kind, key, status, error, finished_at)
        select 'check_source', id::text, 'failed', 'empty', now() from news_sources
          where name = 'Notices for the journey'`)
      await p.link('Background work')
      await p.heading('Background work')
      await p.see('No notices were found on the page')
      await p.audit('admin-work')
      await p.click('Try again: Read an official page')
      await p.see('1 piece of work is tried again.')
      await p.link('Security')
      await p.see('All protections that can be checked here are in place.')
      await p.see(/passwords are stored as a bcrypt hash of 60 characters/)
      await p.see('Logging out ends it at once.')
      await p.see('People who reached a limit against overuse')
      await p.audit('admin-security')
    },
  ],
  [
    'owner tests the voice model and switches voice input on',
    admin,
    async (p) => {
      await student.go('/app/tutor')
      await student.page.getByLabel('Your question').waitFor()
      await student.page.waitForLoadState('networkidle')
      check(
        !(await student.page.getByRole('button', { name: 'Speak instead of typing' }).count()),
        'the microphone shows although voice input is off',
      )
      await p.link('AI settings and budget')
      await p.click('Test the voice model')
      await p.see(/It works\. The reply took/)
      await p.audit('admin-ai-voice')
      await p.turn('Voice input', 'on')
    },
  ],
  [
    'student speaks instead of typing, corrects the words and listens to the answer',
    student,
    async (p) => {
      const { page } = p
      const context = page.context()
      await page.addInitScript(noteVoices)
      await page.addInitScript(noteMicrophones)
      const agreed = async () =>
        (
          await d.setup<{ yes: boolean }>(
            `select voice_consented_at is not null as yes from learning_preferences
               join auth.users u on u.id = user_id where u.email = 'rina@example.test'`,
          )
        )[0]!.yes
      const microphones = () =>
        page.evaluate(() =>
          (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState),
        )
      const speak = () => p.click('Speak instead of typing')
      // The test microphone beeps now and then. Before the first beep a recording is really silent.
      const firstSound = () =>
        page.waitForFunction(() => {
          const bars = document.querySelector<HTMLElement>('[style*="--loudness"]')
          return Number(bars?.style.getPropertyValue('--loudness')) > 0.1
        })
      const field = page.getByLabel('Your question', { exact: true })
      await p.go('/app/tutor')

      // First the student reads who gets the recording. Nothing is recorded before that.
      await speak()
      await p.see(/The recording goes to Groq, an AI company in the USA/)
      await p.click('Not now')
      check(!(await agreed()), 'closing the window counted as an agreement')
      check(!(await microphones()).length, 'the microphone was on before the agreement')

      // Then the browser asks as well, and typing stays possible after a no.
      await speak()
      await p.click('Agree and record')
      await p.see(/Your browser does not allow this website to use the microphone/)
      await p.click('Type instead')
      check(await agreed(), 'the agreement was not saved')

      await context.grantPermissions(['microphone'])
      const asked = ai.requests.length
      const heard = ai.recordings.length
      await speak()
      await p.heading('Recording')
      await page.getByText('0:01').waitFor()
      if (shots) await page.screenshot({ path: join(shots, 'voice-recording.png') })
      await page.getByLabel('বাংলা').check()
      check(ai.recordings.length === heard, 'the recording was sent before it was finished')
      await firstSound()
      await p.click('Done')
      await page.waitForFunction(
        () => document.querySelector('textarea')?.value === 'বাইনারি সার্চ কীভাবে কাজ করে?',
      )
      const { language, type, sound } = ai.recordings.at(-1)!
      check(ai.recordings.length === heard + 1, 'the recording was sent more than once')
      check(language === 'bn' && type === 'webm', `the recording came as ${language} ${type}`)
      check(sound.size > 2000, `the recording has only ${sound.size} bytes`)
      check(
        await field.evaluate((element) => element === document.activeElement),
        'the text field is not ready for corrections',
      )
      check(ai.requests.length === asked, 'the tutor was asked without the student')
      await p.audit('voice-text')

      // A marked word is replaced, and nothing is sent when the student changes their mind.
      await page.getByLabel('Your question').fill('Explain wrong please')
      await field.evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(8, 13))
      await speak()
      await p.heading('Recording')
      await page.getByLabel('English', { exact: true }).check()
      await firstSound()
      await p.click('Done')
      await page.waitForFunction(
        () =>
          document.querySelector('textarea')?.value ===
          'Explain How does binary search work? please',
      )
      const before = ai.recordings.length
      await speak()
      await p.heading('Recording')
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      // A page in the background must not go on recording.
      await speak()
      await p.heading('Recording')
      await page.getByText('0:01').waitFor()
      await firstSound()
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      check(ai.recordings.length === before + 1, 'a cancelled recording was sent')
      const states = await microphones()
      check(
        states.length === 4 && states.every((state) => state === 'ended'),
        `the microphone stayed on: ${states.join(', ')}`,
      )

      // The answer is read sentence by sentence.
      await field.fill('Explain binary search')
      await p.click('Send')
      await p.see('test answer')
      const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said)
      await p.click('Listen')
      check(
        /^This is a test answer with maths O\(log n\)\.$/.test((await said()).at(-1) ?? ''),
        `the voice says: ${(await said()).at(-1)}`,
      )
      await p.audit('voice-listening')
      await p.click('Pause')
      await p.click('Continue')
      check((await said()).length === 2, 'the sentence was not said again after the pause')
      await p.click('Stop')

      await p.go('/app/settings')
      await p.heading('Listening to answers')
      await p.see('This browser has no Hindi voice.')
      await p.audit('settings-voice')
      await p.click('Turn off voice input')
      await p.see(/Before the first recording you read who turns it into text/)
      check(!(await agreed()), 'the agreement stayed after it was taken back')
    },
  ],
  [
    'teacher writes questions, builds a quiz and sets an assignment',
    teacher,
    async (p) => {
      await p.go('/teach')
      await p.see('Maintenance on Sunday')
      await p.link('Create a class')
      await p.fill('Class name', 'CSE AI 2025')
      await p.click('Create class')
      await p.heading('CSE AI 2025')
      await p.link('Questions')
      await p.choose('Stream', 'CSE (AI & ML)')
      await p.choose('Subject', 'PCC-CS301')
      await p.click('Write one')
      await p.fill('Question', 'Which structure is last in, first out?')
      await p.fill('Option 1', 'Queue')
      await p.fill('Option 2', 'Stack')
      await p.page.getByLabel('Option 2 is correct', { exact: true }).check()
      await p.click('Save question')
      await p.see('Which structure is last in, first out?')
      await p.click('Draft with AI')
      await p.click('Write questions with AI')
      await p.see(/Test question 1/)
      await p.audit('teach-questions')
      await p.link('Quizzes and worksheets')
      await p.link('New quiz or worksheet')
      await p.fill('Title', 'Stacks quiz')
      await p.tick('Use this question')
      await p.audit('teach-quiz')
      await p.click('Save')
      await p.link('Quizzes and worksheets')
      await p.see('Stacks quiz')
      await p.link('Print')
      await p.page.getByRole('button', { name: 'Print' }).waitFor()
      await p.audit('teach-print')
      await p.link('Classes')
      await p.page
        .getByRole('main')
        .getByRole('link', { name: /CSE AI 2025/ })
        .click()
      await p.click('New assignment')
      await p.fill('Title', 'Week 1')
      await p.pick('What students do', { label: 'Quiz: Stacks quiz' })
      await p.click('Create assignment')
      await p.page.getByRole('link', { name: /Week 1/ }).waitFor()
      await p.link('Announcements')
      await p.fill('New announcement', 'Welcome to the class')
      await p.click('Post')
      await p.see('Welcome to the class')
      await p.link('Resources')
      await p.fill('Title', 'Reading')
      await p.fill('Notes', 'Read **chapter 1**.')
      await p.click('Share with class')
      await p.see('Reading')
      await p.audit('teach-class')
    },
  ],
  [
    'student joins the class and hands in the quiz',
    student,
    async (p) => {
      const [row] = await d.setup<{ join_code: string }>('select join_code from public.classes')
      await p.go('/app/classes')
      await p.fill('Class code', 'WRONG123')
      await p.click('Join class')
      await p.page.getByRole('alert').first().waitFor()
      await p.fill('Class code', row!.join_code.toLowerCase())
      await p.click('Join class')
      await p.see('Welcome to the class')
      await p.audit('class')
      await p.click('Report the teacher')
      await p.fill('What happened?', 'The teacher writes rude messages')
      await p.audit('class-report')
      await p.click('Send report')
      await p.see('Reported. Thank you.')
      await p.page.getByRole('link', { name: /Week 1/ }).click()
      await p.click('Open the quiz')
      await p.page.waitForURL(/attempt/)
      await p.page.getByRole('radio').first().check()
      await p.click('Submit answers')
      await p.see(/out of/)
    },
  ],
  [
    'teacher reviews the work and sees class performance',
    teacher,
    async (p) => {
      await p.go('/teach')
      await p.audit('teach')
      await p.page.getByRole('link', { name: /Week 1/ }).click()
      await p.see('Rina Das')
      await p.fill('Feedback', 'Good start')
      await p.click('Send review')
      await p.page.getByRole('button', { name: 'Update review' }).waitFor()
      await p.audit('teach-assignment')
      await p.link('See answers')
      await p.see(/out of/)
      await p.link('Teach')
      await p.link('Classes')
      await p.page
        .getByRole('main')
        .getByRole('link', { name: /CSE AI 2025/ })
        .click()
      await p.link('Performance')
      await p.see('Quiz average')
      await p.audit('teach-performance')
      await p.link('Students')
      await p.click('Report')
      await p.fill('What happened?', 'Copied the work of others')
      await p.audit('teach-report')
      await p.click('Send report')
      await p.see('Reported. Thank you.')
      check(!(await p.page.getByText(/rude messages/).count()), 'the teacher sees the report')
    },
  ],
  [
    'student gets a cited answer and practises from the bank',
    student,
    async (p) => {
      await p.go('/app/subjects')
      await p.audit('subjects')
      await p.page
        .getByRole('link', { name: /Data Structure/ })
        .first()
        .click()
      await p.see('Binary search notes')
      await p.heading('The written examination')
      await p.see('70 marks in 3 hours')
      await p.see(/^Group B: 3 of 5 questions, 5 marks each$/)
      await p.audit('subject')
      await p.link('Ask the tutor')
      await p.fill('Your question', 'How does binary search halve the sorted range?')
      await p.click('Send')
      await p.see('Binary search notes')
      await p.audit('tutor-cited')
      await p.go('/app/practice')
      await p.audit('practice')
    },
  ],
  [
    'owner answers reports about people and logs everyone out',
    admin,
    async (p) => {
      await p.go('/admin/reports')
      await p.see('The teacher writes rude messages')
      await p.see('Class: CSE AI 2025')
      await p.audit('admin-reports-people')
      await p.page
        .getByRole('listitem')
        .filter({ hasText: 'rude messages' })
        .getByRole('link', { name: 'Open the account' })
        .click()
      await p.heading('Arun Sen')
      await p.link('1 report')
      await p.see(/^Only reports about one person are shown/)
      check(!(await p.page.getByText('Copied the work').count()), 'reports about others are shown')
      await p.fill('What was done', 'Spoke with the teacher')
      await p.click('Mark as resolved')
      await p.see('No open reports')

      await p.go('/admin/settings')
      await p.confirm('Log everyone out', 'Log everyone out')
      await p.see(/^\d+ logins? ended\.$/)
      await later(student, '/app/history')
      await student.heading('Log in')
      await logIn(student, 'rina@example.test')
      await student.heading('History')
      await p.page.reload()
      await p.heading('Platform settings')
    },
  ],
  [
    'nobody else can read what a student has saved',
    student,
    async () => {
      const idOf = async (email: string) =>
        (await d.setup<{ id: string }>('select id from auth.users where email = $1', [email]))[0]!
          .id
      const rina = await idOf('rina@example.test')
      const tables = await d.setup<{ name: string; owner: string }>(
        `select c.relname as name, a.attname as owner
         from pg_class c join pg_attribute a on a.attrelid = c.oid and not a.attisdropped
         where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
           and a.attname in ('user_id', 'student_id', 'owner_id')`,
      )
      const others = {
        'another student': await idOf('sumana@example.test'),
        'an administrator': await idOf('admin@example.test'),
      }
      // Administrators need these to look after accounts, limits and background work. They hold
      // roles, numbers and states, and nothing that a student has written.
      const forAdmins = /^(user_roles|teacher_profiles|ai_allowances|ai_requests|background_jobs)$/
      let filled = 0
      for (const { name, owner } of tables) {
        const count = `select count(*)::int as n from public.${name} where ${owner} = $1`
        const [own] = await d.setup<{ n: number }>(count, [rina])
        if (!own!.n) continue
        filled++
        for (const [who, id] of Object.entries(others)) {
          if (who === 'an administrator' && forAdmins.test(name)) continue
          // A table that is closed for everyone refuses the question itself.
          const seen = await d.as<{ n: number }>(id, count, [rina]).catch(() => [{ n: 0 }])
          check(!seen[0]!.n, `${who} can read ${seen[0]!.n} rows of a student in ${name}`)
        }
      }
      check(filled >= 12, `only ${filled} tables hold something of the student`)
    },
  ],
  [
    'a login on a shared computer ends with the tab',
    guest,
    async () => {
      const p = await person('Shared computer')
      const logins = () =>
        p.page.evaluate(() =>
          [localStorage, sessionStorage].map(
            (store) => Object.keys(store).filter((name) => name.endsWith('-auth-token')).length,
          ),
        )
      await p.go('/login')
      await p.page.getByLabel('Keep me logged in').uncheck()
      await logIn(p, 'sumana@example.test')
      await p.heading('Welcome, Sumana')
      check(isDeepStrictEqual(await logins(), [0, 1]), 'the login of a shared computer is kept')
      await p.page.reload()
      await p.heading('Welcome, Sumana')
      await p.go('/app/settings')
      await p.see('This is a shared computer')
      await p.audit('settings-shared')
      const next = await p.page.context().newPage()
      await next.goto(`${base}/app/history`)
      await next.getByRole('heading', { name: 'Log in' }).waitFor()
      await next.close()
      // A browser can bring a closed tab back with everything it held. This is such a tab, later.
      await p.page.goto(`${base}/theme.js`)
      await p.page.evaluate(() => sessionStorage.setItem('left-at', String(Date.now() - 61_000)))
      await p.page.goto(`${base}/app`)
      await p.heading('Log in')
      check(isDeepStrictEqual(await logins(), [0, 0]), 'a closed tab brings the login back')
    },
  ],
  [
    'a new password logs out every other device',
    student,
    async (p) => {
      const other = await person('Rina Das')
      await other.go('/reset-password')
      await other.see('This link has expired or was already used.')
      await other.go('/login')
      await logIn(other, 'rina@example.test')
      await other.heading('Welcome, Rina')
      // The link in the email logs the person in and opens this page.
      await other.go('/reset-password')
      await other.fill('New password', `New-${password}`)
      await other.fill('New password again', 'Something-else-1')
      await other.click('Save password')
      await other.see('The two passwords are different.')
      await other.audit('reset-password')
      await other.fill('New password again', `New-${password}`)
      await other.click('Save password')
      await other.heading('Welcome, Rina')
      await later(p, '/app/settings')
      await p.heading('Log in')
      await later(other, '/app')
      await other.heading('Welcome, Rina')

      await p.fill('Email', 'rina@example.test')
      await p.fill('Password', `New-${password}`)
      await p.click('Log in')
      await p.heading('Settings and privacy')
      await p.fill('New password', password)
      await p.click('Change password')
      await p.see(/password was changed/i)
      await later(other, '/app/history')
      await other.heading('Log in')
      await other.close()
    },
  ],
  [
    'student controls their data, logs out and deletes the account',
    student,
    async (p) => {
      await p.go('/app/settings')
      await p.heading('Learning memory')
      await p.audit('settings')
      const download = p.page.waitForEvent('download')
      await p.page.getByRole('button', { name: /Download/ }).click()
      check((await download).suggestedFilename().endsWith('.json'), 'the data export is not JSON')
      // On a phone, the last entry of the menu must not hide behind the bar at the bottom.
      await p.page.setViewportSize({ width: 390, height: 700 })
      await p.click('Open menu')
      await p.click('Log out')
      await p.page.waitForURL(/login|\/$/)
      await p.page.setViewportSize({ width: 1280, height: 850 })
      await p.go('/app/history')
      await p.heading('Log in')
      await logIn(p, 'rina@example.test')
      await p.heading('History')
      await p.go('/app/settings')
      await p.fill('Type DELETE to confirm', 'DELETE')
      await p.click('Delete my account')
      await p.page.waitForURL((url) => !url.pathname.startsWith('/app/settings'))
      const left = await d.setup(`select 1 from auth.users where email = 'rina@example.test'`)
      check(!left.length, 'the account still exists after deletion')
      check(![...api.files.keys()].some((key) => key.startsWith('uploads/')), 'uploads were left')
    },
  ],
]

let done = 0
/** Takes the journeys one after another. Says whether the ones after them can still work. */
async function walk(list: typeof steps) {
  for (const [name, who, run] of list) {
    const start = Date.now()
    try {
      await run(who)
      done++
      console.log(`ok   ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)`)
    } catch (error) {
      const alerts = await who.page
        .getByRole('alert')
        .allInnerTexts()
        .catch(() => [])
      failures.push(
        `${name}: ${(error as Error).message.split('\n').slice(0, 4).join(' ')} [${who.page.url()}] ${alerts.join(' | ')}`,
      )
      console.log(`FAIL ${name}`)
      if (shots) await who.page.screenshot({ path: join(shots, `failed-${done}.png`) })
      if (who !== visitor) return false // Later steps build on this one.
    }
  }
  return true
}
// Visitors change nothing, so their journeys run beside the first ones of the students. The
// administrator changes what everybody sees, and waits until both have finished.
const others = steps.filter(([, who]) => who !== visitor)
const firstAdmin = others.findIndex(([, who]) => who === admin)
try {
  const [, going] = await Promise.all([
    walk(steps.filter(([, who]) => who === visitor)),
    walk(others.slice(0, firstAdmin)),
  ])
  if (going) await walk(others.slice(firstAdmin))
} finally {
  await browser.close()
  server.close()
  await d.close()
}
if (failures.length) {
  console.error(`\nFAILED (${failures.length})\n- ${failures.join('\n- ')}`)
  process.exitCode = 1
} else console.log(`\nPASSED: ${done} journeys`)
