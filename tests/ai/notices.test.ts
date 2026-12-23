// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  findDate,
  guessCategory,
  mainText,
  plain,
  readFeed,
  readLinks,
} from '../../supabase/functions/_shared/notices.ts'
import { look } from '../../supabase/functions/_shared/sources.ts'
import {
  allowsAi,
  isPublicAddress,
  isPublicName,
  mayRead,
  readPage,
  readRobots,
} from '../../supabase/functions/_shared/web.ts'
import { fakeWebsites } from '../support/website'

const HOST = 'www.uni.ac.in'
const PAGE = `https://${HOST}/notices`
const today = new Date('2026-12-24T10:00:00Z')

describe('which addresses the server may ask', () => {
  it.each([
    '0.0.0.0',
    '10.0.0.8',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '192.0.2.1',
    '198.18.0.1',
    '198.51.100.7',
    '203.0.113.9',
    '224.0.0.1',
    '255.255.255.255',
    '999.1.1.1',
    '::1',
    '::',
    '::ffff:10.0.0.1',
    '::ffff:7f00:1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '64:ff9b::a00:1',
    '64:ff9b::7f00:1',
    '64:ff9b::c0a8:101',
    '64:ff9b::a9fe:a9fe',
    '2001:db8::1',
    '2001::1',
    '2002:a00:1::',
    'localhost',
    '',
  ])('refuses %s', (address) => expect(isPublicAddress(address)).toBe(false))
  it.each([
    '14.139.223.139',
    '172.15.0.1',
    '172.32.0.1',
    '100.128.0.1',
    '2606:4700::6810:84e5',
    '64:ff9b::e8b:dfb3',
  ])('accepts %s', (address) => expect(isPublicAddress(address)).toBe(true))

  it.each([
    'localhost',
    '127.0.0.1',
    '[::1]',
    '2130706433',
    '0x7f.1',
    'server',
    'printer.local',
    'db.internal',
    'uni.ac.in.',
    'uni..in',
    'münchen.de',
    'files.lan',
  ])('refuses the name %s', (name) => expect(isPublicName(name)).toBe(false))
  it.each(['uni.ac.in', 'www.uni-of-x.edu.in', 'xn--mnchen-3ya.de'])(
    'accepts the name %s',
    (name) => expect(isPublicName(name)).toBe(true),
  )

  async function problem(change: (sites: ReturnType<typeof fakeWebsites>) => void, url = PAGE) {
    const sites = fakeWebsites()
    sites.pages[PAGE] = '<p>Hello</p>'
    change(sites)
    const error = await readPage(sites.web, { url, host: HOST }).then(
      () => null,
      (reason: { code: string }) => reason.code,
    )
    return { error, asked: sites.requests.map((r) => r.url) }
  }

  it('asks nothing when the name leads into a private network', async () => {
    for (const list of [['10.1.2.3'], ['93.184.216.34', '192.168.0.5'], ['::1'], []]) {
      const { error, asked } = await problem((sites) => (sites.addresses[HOST] = list))
      expect(error).toBe('no_public_address')
      expect(asked).toEqual([])
    }
  })
  it.each([
    'http://www.uni.ac.in/notices',
    'https://www.uni.ac.in:8443/notices',
    'https://admin:secret@www.uni.ac.in/notices',
    'https://other.ac.in/notices',
    'https://www.uni.ac.in.evil.com/notices',
    'https://127.0.0.1/',
    'file:///etc/passwd',
    'not an address',
  ])('never asks %s', async (url) => {
    const { error, asked } = await problem(() => {}, url)
    expect(error).toMatch(/^(address|other_host)$/)
    expect(asked).toEqual([])
  })
  it('checks every redirect like the first address', async () => {
    const redirect = (location: string) =>
      problem((sites) => {
        sites.pages[PAGE] = { status: 302, headers: { Location: location } }
        sites.pages['https://uni.ac.in/new'] = '<p>Moved</p>'
      })
    expect((await redirect('https://uni.ac.in/new')).error).toBeNull()
    expect((await redirect('/notices')).error).toBe('redirects')
    for (const target of [
      'http://169.254.169.254/latest/meta-data',
      'https://169.254.169.254/latest/meta-data',
      'http://uni.ac.in/new',
      'https://evil.com/',
      '//localhost/admin',
      'https://uni.ac.in:22/',
    ]) {
      const { error, asked } = await redirect(target)
      expect(error, target).toMatch(/^(address|other_host)$/)
      expect(asked).toEqual([PAGE])
    }
  })
  it('looks at the address of a host again after a redirect', async () => {
    const { error, asked } = await problem((sites) => {
      sites.pages[PAGE] = { status: 301, headers: { Location: 'https://uni.ac.in/new' } }
      sites.addresses['uni.ac.in'] = ['127.0.0.1']
    })
    expect(error).toBe('no_public_address')
    expect(asked).toEqual([PAGE])
  })
  it('refuses files, very large pages and pages with an error', async () => {
    const answer = (page: { body?: string; status?: number; headers?: Record<string, string> }) =>
      problem((sites) => (sites.pages[PAGE] = page)).then(({ error }) => error)
    expect(await answer({ headers: { 'Content-Type': 'application/pdf' } })).toBe('no_page')
    expect(await answer({ headers: { 'Content-Type': 'application/zip' } })).toBe('no_page')
    expect(await answer({ body: 'x'.repeat(3 * 1024 * 1024 + 1) })).toBe('too_large')
    expect(await answer({ status: 500 })).toBe('status_500')
    expect(await answer({ status: 404 })).toBe('status_404')
  })
  it('gives up when a website stops in the middle of a page', async () => {
    vi.useFakeTimers()
    try {
      const half = new ReadableStream({
        start: (stream) => stream.enqueue(new TextEncoder().encode('<p>The rout')),
      })
      const web = {
        ...fakeWebsites().web,
        fetch: () =>
          Promise.resolve(new Response(half, { headers: { 'Content-Type': 'text/html' } })),
      }
      const result = expect(readPage(web, { url: PAGE, host: HOST })).rejects.toMatchObject({
        code: 'no_answer',
      })
      await vi.advanceTimersByTimeAsync(20_000)
      await result
    } finally {
      vi.useRealTimers()
    }
  })
  it('says honestly who is asking, sends no cookies and asks only for changes', async () => {
    const sites = fakeWebsites()
    sites.pages[PAGE] = { status: 304 }
    const page = await readPage(sites.web, { url: PAGE, host: HOST, etag: '"a1"', modified: 'Mon' })
    expect(page).toBeNull()
    const { headers } = sites.requests[0]!
    expect(headers.get('user-agent')).toContain('UniversityNoticeReader')
    expect(headers.get('if-none-match')).toBe('"a1"')
    expect(headers.get('if-modified-since')).toBe('Mon')
    expect(headers.get('cookie')).toBeNull()
  })
})

describe('the rules of a website', () => {
  it('follows the longest rule that fits', () => {
    const robots = `# rules
User-agent: *
Disallow: /private/   # not this
Allow: /private/notices
Disallow: /*.php$
Disallow: /search?q=

User-agent: OtherBot
Disallow: /`
    expect(mayRead(robots, '/notices')).toBe(true)
    expect(mayRead(robots, '/private/a')).toBe(false)
    expect(mayRead(robots, '/private/notices/1')).toBe(true)
    expect(mayRead(robots, '/notice.php')).toBe(false)
    expect(mayRead(robots, '/notice.php?id=1')).toBe(true)
    expect(mayRead(robots, '/search?q=x')).toBe(false)
    expect(mayRead('', '/anything')).toBe(true)
    expect(mayRead('User-agent: *\nDisallow:', '/anything')).toBe(true)
    expect(mayRead('User-agent: *\nDisallow: /', '/anything')).toBe(false)
  })
  it('puts rules for this reader before the rules for everyone', () => {
    const robots = `User-agent: *\nDisallow:\n\nUser-agent: A\nUser-agent: UniversityNoticeReader\nDisallow: /`
    expect(mayRead(robots, '/notices')).toBe(false)
  })
  it('reads nothing when the rules cannot be read, and everything without rules', async () => {
    const sites = fakeWebsites()
    expect(await readRobots(sites.web, HOST)).toBe('')
    for (const status of [401, 403, 500, 503]) {
      sites.pages[`https://${HOST}/robots.txt`] = { status }
      await expect(readRobots(sites.web, HOST)).rejects.toMatchObject({ code: 'robots' })
    }
  })
  it('does not open a page that is closed to programs', async () => {
    const sites = fakeWebsites()
    sites.pages[`https://${HOST}/robots.txt`] = 'User-agent: *\nDisallow: /notices'
    sites.pages[PAGE] = '<a href="/a.pdf">Examination notice of the year</a>'
    await expect(look(sites.web, { url: PAGE, host: HOST, way: 'page' })).rejects.toMatchObject({
      code: 'robots',
    })
    expect(sites.requests.map((r) => r.url)).toEqual([`https://${HOST}/robots.txt`])
  })
  it('knows when an AI may not use the texts', () => {
    expect(allowsAi('User-agent: *\nContent-Signal: search=yes, ai-input=no, ai-train=no')).toBe(
      false,
    )
    expect(allowsAi('User-agent: *\nContent-Signal: search=yes, ai-train=no')).toBe(true)
  })
})

describe('finding notices', () => {
  it.each([
    ['Notice dated 05/11/2026', '2026-11-05'],
    ['12.03.2026 Holiday list', '2026-03-12'],
    ['2026-10-01', '2026-10-01'],
    ['Published on 7th March, 2026', '2026-03-07'],
    ['March 7, 2026', '2026-03-07'],
    ['3 Sept 2026', '2026-09-03'],
    ['তারিখ ১৫-০৮-২০২৬', '2026-08-15'],
    ['31/02/2026', null],
    ['01/01/2027', null],
    ['Examination 2026', null],
    ['Session 2025-26', null],
    ['Ref. 12/2026', null],
  ])('reads the date in "%s"', (text, date) => expect(findDate(text, today)).toBe(date))

  it.each([
    ['Form fill-up for the 3rd semester', 'form_fill_up'],
    ['Downloading of admit card', 'admit_card'],
    ['Routine of the Odd Semester Examination', 'exam_schedule'],
    ['Publication of results of B.Sc.', 'result'],
    ['Online application for review (PPR)', 'revaluation'],
    ['Swami Vivekananda Scholarship', 'scholarship'],
    ['Academic calendar 2026-27', 'calendar'],
    ['Revised syllabus of Botany', 'syllabus'],
    ['University will remain closed on Monday', 'holiday'],
    ['Second round of counselling', 'counselling'],
    ['Registration of students', 'registration'],
    ['Backlog examination', 'backlog'],
    ['Admission to M.Tech.', 'admission'],
    ['Notice about the examination hall', 'exam_notice'],
    ['Tender for chairs', 'circular'],
  ])('sorts "%s"', (title, category) => expect(guessCategory(title)).toBe(category))

  it('takes the title from the row when the link only says "Download"', () => {
    const found = readLinks(
      `<table><tr><th>No</th><th>Notice</th><th>Date</th></tr>
       <tr><td>1.</td><td>Form fill-up of the 3rd semester</td><td>05/11/2026</td>
         <td><a href="files/form.pdf">Download</a></td></tr>
       <tr><td>2.</td><td>Holiday list &amp; calendar</td><td>01/11/2026</td>
         <td><a href='/files/list.pdf#page=2'><b>Click here</b></a></td></tr></table>`,
      'https://www.uni.ac.in/notices/',
    )
    expect(found).toEqual([
      expect.objectContaining({
        url: 'https://www.uni.ac.in/notices/files/form.pdf',
        document_url: 'https://www.uni.ac.in/notices/files/form.pdf',
        published_on: '2026-11-05',
        category: 'form_fill_up',
      }),
      expect.objectContaining({ url: 'https://www.uni.ac.in/files/list.pdf' }),
    ])
    expect(found.map((n) => n.title)).toEqual([
      'Form fill-up of the 3rd semester',
      'Holiday list & calendar',
    ])
  })
  it('joins the title, the date and the file of one notice', () => {
    const found = readLinks(
      `<table><tr><td><a href="/n/1">Result of B.Sc. 3rd semester</a></td><td>02.12.2026</td>
         <td><a href="/f/1.pdf">Download</a></td></tr></table>
       <div class="list">
         <div class="card"><div>12 Nov 2026</div><h4><a href="/n/2">Holiday for Kali Puja</a></h4></div>
         <div class="card"><div>10 Nov 2026</div><h4><a href="/n/3">Last date extended to 05/12/2026</a></h4></div>
       </div>
       <article><header><h2><a href="/2026/10/09/fees">Fees of the hostel</a></h2></header></article>
       <ul><li><a href="/n/4">পরীক্ষার বিজ্ঞপ্তি</a> ০১/১২/২০২৬<li><a href="/n/5" title="Notice about the new library hours">Notice about the…</a></ul>`,
      PAGE,
    )
    const rows = found.map((n) => [n.url.replace(`https://${HOST}`, ''), n.title, n.published_on])
    expect(rows).toEqual([
      ['/n/1', 'Result of B.Sc. 3rd semester', '2026-12-02'],
      ['/n/2', 'Holiday for Kali Puja', '2026-11-12'],
      ['/n/3', 'Last date extended to 05/12/2026', '2026-11-10'],
      ['/2026/10/09/fees', 'Fees of the hostel', '2026-10-09'],
      ['/n/4', 'পরীক্ষার বিজ্ঞপ্তি', '2026-12-01'],
      ['/n/5', 'Notice about the new library hours', null],
    ])
    expect(found[0]!.document_url).toBe(`https://${HOST}/f/1.pdf`)
    expect(found[4]!.category).toBe('exam_notice')
  })
  it('leaves out purchases and jobs, which are not news for students', () => {
    const found = readLinks(
      `<ul><li><a href="/1">E-Tender for laboratory equipment</a></li>
       <li><a href="/2">Walk-in interview for a JRF position</a></li>
       <li><a href="/3">Interview for admission to the Ph.D. programme</a></li></ul>`,
      PAGE,
    )
    expect(found.map((n) => n.title)).toEqual(['Interview for admission to the Ph.D. programme'])
  })
  it('takes only the main part of a page for a summary', () => {
    const page =
      '<nav>Menu</nav><main><h1>Fees</h1><p>Pay by <b>5</b> May.</p></main><p>Contact</p>'
    expect(mainText(page)).toBe('Fees Pay by 5 May.')
    expect(mainText('<p>Only this</p>')).toBe('Only this')
  })
  it('leaves out menus, scripts, private addresses and links without words', () => {
    const found = readLinks(
      `<header><a href="/about">About the university</a></header>
       <nav><a href="/x">Examination section</a></nav>
       <script>document.write('<a href="/y">Secret examination notice</a>')</script>
       <!-- <a href="/z">Old examination notice</a> -->
       <a href="http://192.168.1.10/result.pdf">Result of the examination</a>
       <a href="https://localhost/a">Local examination notice</a>
       <a href="javascript:alert(1)">Important examination notice</a>
       <a href="mailto:office@uni.ac.in">Write to the office</a>
       <a href="https://name:word@uni.ac.in/a">Examination notice of today</a>
       <a href="/">Home of the university</a>
       <a href="/12"><img src="new.gif"></a>
       <ul><li><a href="/n/1?utm_source=x&id=7">Examination notice <img src="new.gif"></a></li></ul>
       <footer><a href="/contact">Contact the university</a></footer>`,
      PAGE,
    )
    expect(found.map((n) => n.url)).toEqual(['https://www.uni.ac.in/n/1?id=7'])
    expect(found[0]!.title).toBe('Examination notice')
  })
  it('keeps text as text', () => {
    const [found] = readLinks(
      '<p><a href="/n"><b>Result</b> of &lt;script&gt;alert(1)&lt;/script&gt; the examination\u202e\u0000</a></p>',
      PAGE,
    )
    expect(found!.title).toBe('Result of <script>alert(1)</script> the examination')
    expect(plain('a<br>b &amp;amp; c&#8217;s &#0;')).toBe('a b &amp; c’s')
  })
  it('reads RSS and Atom feeds', () => {
    const rss = readFeed(
      `<rss><channel><title>News</title><link>https://www.uni.ac.in</link>
       <item><title><![CDATA[Admit cards &#8211; B.A.]]></title><link>https://www.uni.ac.in/admit</link>
         <pubDate>Mon, 21 Dec 2026 05:30:00 +0000</pubDate>
         <description><![CDATA[<p>From <b>Monday</b>.</p> <p>The post Admit cards appeared first on Uni.</p>]]></description></item>
       <item><title>Bad</title><link>http://10.0.0.1/x</link></item></channel></rss>`,
      PAGE,
    )
    expect(rss).toEqual([
      {
        title: 'Admit cards – B.A.',
        url: 'https://www.uni.ac.in/admit',
        document_url: null,
        published_on: '2026-12-21',
        description: 'From Monday.',
        category: 'admit_card',
      },
    ])
    const atom = readFeed(
      `<feed><entry><title>Results are out</title><link rel="self" href="https://www.uni.ac.in/self"/>
       <link rel="alternate" href="/results"/><updated>2026-12-20T00:00:00Z</updated></entry></feed>`,
      PAGE,
    )
    expect(atom[0]).toMatchObject({
      url: 'https://www.uni.ac.in/results',
      published_on: '2026-12-20',
      category: 'result',
    })
  })
  it('stays quick with a page that was made to be slow', () => {
    const start = performance.now()
    readLinks('<a href="/a"'.repeat(20_000), PAGE)
    readLinks('<div>'.repeat(20_000) + '<a href="/a">Examination notice</a>', PAGE)
    readLinks('<a href="/a">'.repeat(20_000), PAGE)
    readLinks('<script>'.repeat(20_000), PAGE)
    plain('<'.repeat(100_000))
    readFeed('<item>'.repeat(20_000), PAGE)
    mayRead(`User-agent: *\nDisallow: /${'*a'.repeat(200)}`, `/${'a'.repeat(400)}b`)
    expect(performance.now() - start).toBeLessThan(4000)
  })
})
