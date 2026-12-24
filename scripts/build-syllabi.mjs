/**
 * Turns the syllabi and questions in content/syllabi into database migrations.
 *
 *   node scripts/build-syllabi.mjs           check the files and count what is in them
 *   node scripts/build-syllabi.mjs --write   check them and write the migrations
 *
 * content/syllabi/README.md explains the format of every file. The migrations call the function
 * private.load_syllabi, so a later group of universities only needs new entries in `outputs` and
 * `questionOutputs`. A migration that the live database already has is never written again.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const content = new URL('../content/', import.meta.url)
const folder = new URL('syllabi/', content)
/** The newest migration of the live database. */
const live = '20261224001000'
/** The files in questions/ that each migration contains. */
const questionOutputs = {
  '20261224000700_questions_for_more_subjects.sql': [
    'commerce',
    'humanities',
    'life-sciences',
    'more-topics',
    'physical-sciences',
    'social-science',
  ],
  '20261225000100_questions_for_health_and_more.sql': [
    'health',
    'health-practice',
    'more-arts-and-science',
  ],
}
const outputs = {
  calcutta: '20261224000800_syllabi_calcutta.sql',
  kalyani: '20261224000900_syllabi_kalyani.sql',
  'west-bengal-state': '20261224001000_syllabi_west_bengal_state.sql',
  bankura: '20261225000200_syllabi_bankura.sql',
  'health-sciences': '20261225000300_syllabi_health_sciences.sql',
}
const marks = { a: 1, b: 5, c: 15 }
const problems = []
const check = (isFine, problem) => isFine || problems.push(problem)

/** The lines of a file that say something, with a place for error messages. */
const linesOf = (file, from = folder) =>
  readFileSync(new URL(file, from), 'utf8')
    .split(/\r?\n/)
    .map((line, i) => ({ line: line.trim(), where: `${file}:${i + 1}` }))
    .filter(({ line }) => line && !/^#(?!#)/.test(line))
const cells = (line) => line.split('|').map((cell) => cell.trim())
const between = (text, least, most) => text.length >= least && text.length <= most

function readPairs(file) {
  const pairs = new Map()
  for (const { line, where } of linesOf(file)) {
    const at = line.indexOf(' = ')
    check(at > 0 && !pairs.has(line.slice(0, at)), `${where}: cannot read this line`)
    pairs.set(line.slice(0, at), line.slice(at + 3))
  }
  return pairs
}

/** Blocks that start with "= name". Returns the lines of each one. */
function readBlocks(file) {
  const blocks = new Map()
  let rows = []
  for (const row of linesOf(file)) {
    if (!row.line.startsWith('= ')) {
      rows.push(row)
      continue
    }
    const name = row.line.slice(2)
    check(!blocks.has(name), `${row.where}: ${name} is there twice`)
    blocks.set(name, (rows = []))
  }
  return blocks
}

const sources = new Map(
  linesOf('sources.txt').map(({ line, where }) => {
    const [id, url, day] = cells(line)
    check(/^https:\/\/\S+$/.test(url) && /^\d{4}-\d\d-\d\d$/.test(day), `${where}: bad source`)
    return [id, { url, day }]
  }),
)
const notes = readPairs('notes.txt')
const patterns = new Map(
  [...readBlocks('patterns.txt')].map(([head, rows]) => {
    const [slug, full, minutes] = cells(head)
    const groups = rows.map(({ line, where }) => {
      const [name, each, ask, answer] = cells(line)
      check(name && Number(each) > 0 && Number(ask) >= Number(answer), `${where}: bad group`)
      return { name, marks: Number(each), ask: Number(ask), answer: Number(answer) }
    })
    const sum = groups.reduce((total, group) => total + group.marks * group.answer, 0)
    check(sum === Number(full), `patterns.txt: ${slug} adds up to ${sum}, not ${full}`)
    return [slug, { marks: Number(full), ...(minutes && { minutes: Number(minutes) }), groups }]
  }),
)

// Questions --------------------------------------------------------------------

const oldSets = readdirSync(new URL('important-questions/', content)).flatMap((file) =>
  linesOf(`important-questions/${file}`, content)
    .filter(({ line }) => line.startsWith('## '))
    .map(({ line }) => line.slice(3).split(' | ')[0]),
)
const sets = new Map()
const questionFiles = readdirSync(new URL('questions/', folder))
  .filter((file) => file !== 'links.txt')
  .map((file) => file.replace('.txt', ''))
  .sort()
const planned = Object.values(questionOutputs).flat()
check([...planned].sort().join() === questionFiles.join(), `questionOutputs is not complete`)
for (const file of questionFiles) {
  let set
  for (const { line, where } of linesOf(`questions/${file}.txt`)) {
    if (line.startsWith('## ')) {
      const [slug, title] = line.slice(3).split(' | ')
      check(/^[a-z0-9-]{2,80}$/.test(slug) && between(title ?? '', 2, 200), `${where}: bad heading`)
      check(!sets.has(slug) && !oldSets.includes(slug), `${where}: ${slug} is there twice`)
      sets.set(slug, (set = { slug, title, file, questions: [] }))
      continue
    }
    const match = /^([abc])(\*?) (.+?) \| (.+?) \| (.+)$/.exec(line)
    if (!match) {
      problems.push(`${where}: cannot read "${line.slice(0, 50)}"`)
      continue
    }
    const [, letter, star, topic, prompt, answer] = match
    check((line.match(/\$/g) ?? []).length % 2 === 0, `${where}: unbalanced $`)
    check(between(prompt, 12, 1500) && between(topic, 2, 80), `${where}: length`)
    check(!set.questions.some((q) => q.prompt === prompt), `${where}: repeated`)
    set.questions.push({
      marks: marks[letter],
      topic,
      prompt,
      // Points become a list, so that a reader can tick them off.
      answer: letter === 'a' ? answer : answer.split(/;\s+/).join('\n'),
      core: star === '*',
    })
  }
}
for (const { slug, questions } of sets.values()) {
  const of = (value) => questions.filter((q) => q.marks === value).length
  check(of(1) >= 3 && of(5) >= 3 && of(15) >= 2, `${slug}: too few questions`)
  questions.sort((x, y) => x.marks - y.marks)
}
const links = readBlocks('questions/links.txt')

// Syllabi ----------------------------------------------------------------------

/** Splits on ";" but not inside { }. */
const split = (text) => text.split(/;(?![^{]*\})/).map((part) => part.trim())

function readPapers({ line, where }, source) {
  const semester = Number(line[0])
  check(semester >= 1 && semester <= 8 && line[1] === ' ', `${where}: no semester`)
  return split(line.slice(2)).flatMap((item) => {
    const options = item.startsWith('{') ? item.slice(1, -1).split('|') : [item]
    const papers = options.map((option) => {
      const [, code = '', name = ''] = /^(\S+) (.+)$/.exec(option.trim()) ?? []
      check(/^[A-Za-z0-9./_-]{1,40}$/.test(code), `${where}: bad code "${option}"`)
      check(between(name, 2, 200) && !/[{}|]/.test(name), `${where}: bad name "${option}"`)
      return { semester, code, name, source }
    })
    // Papers with the same group are alternatives. It carries the code of the first one.
    return papers.map((paper) => ({ ...paper, group: papers.length > 1 ? papers[0].code : '' }))
  })
}

function readUnits(course) {
  const file = `units/${course.slug}.txt`
  if (!existsSync(new URL(file, folder))) return
  for (const [code, rows] of readBlocks(file)) {
    const paper = course.papers.find((p) => p.code === code)
    if (!paper) {
      problems.push(`${file}: ${code} is not in the list`)
      continue
    }
    const seen = new Set()
    paper.units = rows.map(({ line, where }) => {
      const [number, title, hours = '', topics = ''] = cells(line)
      check(/^\d+$/.test(number) && number >= 1 && number <= 50, `${where}: bad number`)
      check(!seen.has(number), `${where}: unit ${number} is there twice`)
      seen.add(number)
      check(between(title, 2, 200), `${where}: bad title`)
      check(/^\d*$/.test(hours) && hours <= 200, `${where}: bad hours`)
      const names = [...new Set(topics.split(';').map((topic) => topic.trim()))].filter(Boolean)
      for (const name of names) check(between(name, 2, 200), `${where}: bad topic "${name}"`)
      return [Number(number), title, hours ? Number(hours) : null, names]
    })
  }
}

const inWords = (year) => `${year}-${String(year + 1).slice(2)}`
const used = new Set()

function readUniversity(file) {
  let university
  let fresh = []
  const courses = []
  for (const row of linesOf(`${file}.txt`)) {
    const { line, where } = row
    if (line.startsWith('university ')) {
      const [code, short, page, framework, regulation] = cells(line.slice(11))
      university = { code, short, page, framework, regulation }
    } else if (line.startsWith('new ')) {
      fresh = line
        .slice(4)
        .split(';')
        .map((slug) => slug.trim())
    } else if (line.startsWith('= ')) {
      const [slug, degree, subject, short, area, years, source, length = ''] = cells(line.slice(2))
      check(sources.has(source), `${where}: no source ${source}`)
      const last = courses.at(-1)
      if (!degree) {
        check(last?.slug === slug, `${where}: ${slug} does not continue the course above it`)
        last.source = source
        continue
      }
      const [from, to] = years.split('-').map(Number)
      check(from >= 2020 && from <= 2100 && !(to < from), `${where}: bad years`)
      check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug), `${where}: bad name`)
      check(!courses.some((course) => course.slug === slug), `${where}: ${slug} is there twice`)
      const subjects = subject.split('+')
      const programmes = degree.split('+').map((name, i) => ({
        degree: name,
        branch: subjects[i] ?? subjects[0],
        // Every version of a course has the same address, and the year follows it.
        slug:
          slug.replace(/-20\d\d$/, '') +
          (i ? `-${name.replace(/ .*/, '').replace(/\W/g, '').toLowerCase()}` : ''),
      }))
      for (const programme of programmes) check(programme.slug.length <= 40, `${where}: too long`)
      const [, terms, kind] = /^(\d+) (semester|year)s$/.exec(length) ?? []
      check(!length || terms, `${where}: bad length`)
      courses.push({
        slug,
        programmes,
        short,
        area,
        from,
        to: to ?? null,
        source,
        ...(terms && { terms: Number(terms), termKind: kind }),
        papers: [],
      })
    } else courses.at(-1).papers.push(...readPapers(row, courses.at(-1).source))
  }
  for (const slug of fresh)
    check(
      courses.some((course) => course.slug === slug),
      `${file}.txt: no course ${slug}`,
    )

  for (const course of courses) {
    const { slug, papers } = course
    const last = Math.max(...papers.map((paper) => paper.semester))
    check(last <= (course.terms ?? 8), `${file}.txt: ${slug} is longer than it says`)
    const codes = papers.map((paper) => paper.code)
    const twice = codes.filter((code, i) => codes.indexOf(code) !== i)
    check(!twice.length, `${file}.txt: ${slug} uses a code twice: ${twice}`)
    readUnits(course)
    for (const { line } of links.get(slug) ?? []) {
      const at = line.indexOf(' = ')
      const paper = papers.find((p) => p.code === line.slice(0, at))
      const slugs = line
        .slice(at + 3)
        .split(',')
        .map((set) => set.trim())
      if (!paper) problems.push(`links.txt: ${slug} has no paper ${line.slice(0, at)}`)
      else paper.sets = slugs
      for (const set of slugs) {
        check(sets.has(set) || oldSets.includes(set), `links.txt: no set ${set}`)
        used.add(set)
      }
    }
    // The document that most papers come from stands for the syllabus.
    const count = (source) => papers.filter((paper) => paper.source === source).length
    const documents = [...new Set(papers.map((paper) => paper.source))]
    course.source = documents.sort((a, b) => count(b) - count(a))[0]
    course.isNew = fresh.includes(slug)
  }
  return { file, university, courses }
}

const universities = Object.keys(outputs).map(readUniversity)
const courses = universities.flatMap((u) => u.courses)
const known = new Set(courses.map((course) => course.slug))
for (const [file, map] of Object.entries({ notes, patterns, links }))
  for (const slug of map.keys()) check(known.has(slug), `${file}.txt: no course ${slug}`)
for (const slug of sets.keys()) check(used.has(slug), `no paper uses the set ${slug}`)

// Counting ---------------------------------------------------------------------

const total = (list, count) => list.reduce((sum, item) => sum + count(item), 0)
const unitsOf = (paper) => paper.units ?? []
for (const { university, courses } of universities) {
  const papers = courses.flatMap((course) => course.papers)
  const units = papers.flatMap(unitsOf)
  console.log(
    `${university.short}: ${courses.length} syllabi for ${new Set(courses.flatMap((c) => c.programmes.map((p) => p.slug))).size} courses, ${papers.length} papers ` +
      `(${papers.filter((p) => unitsOf(p).length).length} with units, ${papers.filter((p) => p.sets).length} with questions), ` +
      `${units.length} units, ${total(units, (unit) => unit[3].length)} topics`,
  )
}
console.log(
  `${sets.size} new sets with ${total([...sets.values()], (s) => s.questions.length)} questions`,
)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}

// Writing ----------------------------------------------------------------------

const json = (value) => `$json$${JSON.stringify(value)}$json$::jsonb`
function write(name, sql) {
  if (name.slice(0, live.length) <= live) return
  if (sql.split('$json$').length !== 3) throw new Error(`${name}: the text contains $json$`)
  writeFileSync(new URL(`../supabase/migrations/${name}`, import.meta.url), sql)
  console.log(`Wrote ${(sql.length / 1024).toFixed(0)} KB to ${name}`)
}

if (process.argv.includes('--write')) {
  for (const [name, files] of Object.entries(questionOutputs))
    write(
      name,
      `-- Written by scripts/build-syllabi.mjs from the files in content/syllabi. Do not edit by hand.
--
-- Questions for subjects outside engineering. They were written for ShikkhaSetu. They are not past
-- papers and not a prediction, and every set stays "unverified" until a teacher has checked it.

select private.load_question_sets(${json(
        [...sets.values()]
          .filter((set) => files.includes(set.file))
          .map(({ slug, title, questions }) => ({ slug, title, questions })),
      )});
`,
    )
  for (const { file, university, courses } of universities)
    write(
      outputs[file],
      `-- Written by scripts/build-syllabi.mjs from the files in content/syllabi. Do not edit by hand.
--
-- Syllabi of undergraduate courses, read from the documents that the university has published at
-- ${university.page} (each version names its own document).
-- Only facts were taken over: papers, units, hours and topics. Every version stays "unverified"
-- until an administrator compares it with its source.

select private.load_syllabi(${json({
        university: university.code,
        courses: courses.map((course) => {
          const withUnits = course.papers.filter((paper) => unitsOf(paper).length).length
          const { url, day } = sources.get(course.source)
          const pattern = patterns.get(course.slug)
          return {
            programmes: course.programmes,
            short: course.short,
            area: course.area,
            isNew: course.isNew,
            label: `${university.framework}, ${inWords(course.from)}`,
            regulation: university.regulation,
            from: course.from,
            to: course.to,
            ...(course.terms && { terms: course.terms, termKind: course.termKind }),
            source: url,
            day,
            notes: [
              course.terms
                ? 'All papers of the course are listed.'
                : 'Only the major papers are listed, because minor, skill, ability and value-added papers differ from student to student.',
              withUnits === course.papers.length
                ? 'Every paper has its units and topics.'
                : withUnits
                  ? `${withUnits} of ${course.papers.length} papers have their units and topics.`
                  : '',
              notes.get(course.slug) ?? '',
              'An autonomous college can have its own syllabus.',
            ]
              .filter(Boolean)
              .join(' '),
            pattern: pattern ? { ...pattern, source_url: url } : null,
            papers: course.papers.map((paper) => ({
              semester: paper.semester,
              code: paper.code,
              name: paper.name,
              group: paper.group,
              source: sources.get(paper.source).url,
              sets: paper.sets ?? [],
              units: unitsOf(paper),
            })),
          }
        }),
      })});
`,
    )
}
