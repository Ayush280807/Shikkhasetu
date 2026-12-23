/**
 * Turns content/curriculum.txt and content/important-questions/*.txt into one database migration.
 *
 *   node scripts/build-content.mjs           check the files and show what is missing
 *   node scripts/build-content.mjs --write   check them and write the migration
 *
 * Question files look like this. Names after ">" are the papers that use the set. "@me,ae" limits a
 * name to those programmes, because "Mathematics-III" is a different paper in different branches.
 *
 *   ## control-systems | Control Systems
 *   > control system; control system engineering
 *   a* Stability | What does a pole in the right half plane mean? | The system is unstable.
 *   b Root locus | State the rules for drawing a root locus. | symmetry; start and end; asymptotes
 *
 * a, b and c are 1, 5 and 15 marks. A star marks a question to revise first.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const content = new URL('../content/', import.meta.url)
const output = new URL(
  '../supabase/migrations/20261223000900_curriculum_and_questions.sql',
  import.meta.url,
)
const index = 'https://makautexam.net/aicte_details/'
const nepSource = `${index}Coursestructurenep/curriculum_btechnep26.pdf`
const marks = { a: 1, b: 5, c: 15 }
const problems = []

const tidy = (name) =>
  name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/organis/g, 'organiz')
    .replace(/optimis/g, 'optimiz')
    .replace(/behaviour/g, 'behavior')
    .replace(/fibre/g, 'fiber')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Splits on ";" but not inside { }. */
function split(text) {
  const parts = ['']
  let depth = 0
  for (const letter of text) {
    if (letter === '{') depth += 1
    if (letter === '}') depth -= 1
    if (letter === ';' && depth === 0) parts.push('')
    else parts[parts.length - 1] += letter
  }
  return parts.map((part) => part.trim())
}
const cut = (text) => [text.slice(0, text.indexOf(' ')), text.slice(text.indexOf(' ') + 1).trim()]

function readCurriculum() {
  const blocks = {}
  const programmes = []
  let area = ''
  let papers = []
  for (const line of readFileSync(new URL('curriculum.txt', content), 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('area ')) area = line.slice(5)
    else if (line.startsWith('block ')) papers = blocks[line.slice(6)] = []
    else if (line.startsWith('use ')) papers.push(...blocks[line.slice(4)])
    else if (line.startsWith('= ')) {
      const [slug, code, short, name, year, source, nep] = line
        .slice(2)
        .split('|')
        .map((part) => part.trim())
      papers = []
      programmes.push({ slug, code, short, name, area, year: Number(year), source, nep, papers })
    } else {
      const semester = Number(line[0])
      for (const item of split(line.slice(2))) {
        const choice = item.match(/^(\S*)\{(.+)\}$/)
        if (!choice) {
          const [code, name] = cut(item)
          papers.push({ semester, code, name, group: '' })
          continue
        }
        const options = choice[2].split('|').map(cut)
        const group = options.length > 1 ? choice[1] || options[0][0] : ''
        for (const [code, name] of options)
          papers.push({ semester, code: choice[1] + code, name, group })
      }
    }
  }
  const versions = programmes.flatMap((programme) => {
    const { slug, year, source, code, nep } = programme
    const label = `AICTE model curriculum, ${year}-${String(year + 1).slice(2)}`
    const [nepCode, nepGroup] = (nep ?? '').split(' ')
    const list = [
      {
        slug,
        code,
        label: slug === 'agri' ? 'ICAR Sixth Deans Committee curriculum, 2026-27' : label,
        from: year,
        to: nepCode ? 2025 : null,
        source: index + source,
        papers: programme.papers,
      },
    ]
    if (nepCode)
      list.push({
        slug,
        code: nepCode,
        label: 'NEP 2020 curriculum, 2026-27',
        from: 2026,
        to: null,
        source: nepSource,
        papers: blocks[`nep-${nepGroup}`],
      })
    return list
  })
  for (const { slug, label, papers } of versions) {
    const codes = papers.map((paper) => paper.code)
    const twice = codes.filter((code, i) => codes.indexOf(code) !== i)
    if (twice.length) problems.push(`${slug}, ${label}: code used twice: ${twice}`)
  }
  return { programmes, versions }
}

function readQuestions() {
  const folder = new URL('important-questions/', content)
  const sets = []
  for (const file of readdirSync(folder).sort()) {
    let set
    readFileSync(new URL(file, folder), 'utf8')
      .split(/\r?\n/)
      .forEach((line, i) => {
        const where = `${file}:${i + 1}`
        if (!line || line.startsWith('# ')) return
        if (line.startsWith('## ')) {
          const [slug, title] = line.slice(3).split(' | ')
          set = { slug, title, names: [], questions: [], file }
          if (!title || !/^[a-z0-9-]+$/.test(slug)) problems.push(`${where}: bad heading`)
          if (sets.some((other) => other.slug === slug)) problems.push(`${where}: ${slug} repeated`)
          sets.push(set)
        } else if (line.startsWith('> ')) {
          for (const name of line.slice(2).split(';')) {
            const [plain, only] = name.trim().split('@')
            set.names.push({ name: tidy(plain), only: only?.split(',') })
          }
        } else {
          const match = line.match(/^([abc])(\*?) (.+?) \| (.+?) \| (.+)$/)
          if (!match) return problems.push(`${where}: cannot read "${line.slice(0, 50)}"`)
          const [, letter, star, topic, prompt, answer] = match
          if ((line.match(/\$/g) ?? []).length % 2) problems.push(`${where}: unbalanced $`)
          if (prompt.length < 12 || prompt.length > 1500 || topic.length > 80)
            problems.push(`${where}: length`)
          if (set.questions.some((q) => q.prompt === prompt)) problems.push(`${where}: repeated`)
          set.questions.push({
            marks: marks[letter],
            topic,
            prompt,
            // Points become a list, so that a reader can tick them off.
            answer: letter === 'a' ? answer : answer.split(/;\s+/).join('\n'),
            core: star === '*',
          })
        }
      })
  }
  for (const { slug, questions } of sets) {
    const of = (value) => questions.filter((q) => q.marks === value).length
    if (of(1) < 3 || of(5) < 3 || of(15) < 2) problems.push(`${slug}: too few questions`)
    questions.sort((x, y) => x.marks - y.marks)
  }
  return sets
}

const { programmes, versions } = readCurriculum()
const sets = readQuestions()

const used = new Set()
const missing = new Map()
for (const version of versions)
  for (const paper of version.papers) {
    const name = tidy(paper.name)
    paper.sets ??= {}
    paper.sets[version.slug] = sets
      .filter((set) =>
        set.names.some((entry) => {
          const fits = entry.name === name && (!entry.only || entry.only.includes(version.slug))
          if (fits) used.add(`${set.slug} ${entry.name}`)
          return fits
        }),
      )
      .map((set) => set.slug)
    if (!paper.sets[version.slug].length)
      missing.set(name, [...(missing.get(name) ?? []), version.slug])
  }
for (const set of sets)
  for (const { name } of set.names)
    if (!used.has(`${set.slug} ${name}`)) problems.push(`${set.slug}: no paper is named "${name}"`)

const papers = versions.flatMap((version) => version.papers.map((paper) => ({ version, paper })))
const questions = sets.reduce((sum, set) => sum + set.questions.length, 0)
console.log(
  `${programmes.length} programmes, ${versions.length} syllabus versions, ${papers.length} papers`,
)
console.log(`${sets.length} question sets, ${questions} questions`)
console.log(`${missing.size} paper names have no questions yet`)
if (process.argv.includes('--missing'))
  console.log([...missing].map(([name, slugs]) => `${name} (${slugs.join(' ')})`).join('\n'))
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}

if (process.argv.includes('--write')) {
  if (missing.size) throw new Error('Some papers have no questions. Run with --missing.')
  const json = (value) => `$json$${JSON.stringify(value)}$json$::jsonb`
  const sql = `-- Written by scripts/build-content.mjs from the files in content/. Do not edit by hand.
--
-- Programmes and papers come from MAKAUT's published course structures (read 23 December 2026).
-- Every version stays "unverified" until an administrator compares it with its source.
-- The questions were written for ShikkhaSetu. They are not past papers and not a prediction,
-- and every set stays "unverified" until a teacher has checked it.

do $$
declare uni uuid;
begin
  select id into strict uni from public.universities where short_name = 'MAKAUT';

  insert into public.programmes (university_id, degree, branch, code, semesters, slug, short_name, area)
  select uni, 'B.Tech', p.name, p.code, 8, p.slug, p.short, p.area
  from jsonb_to_recordset(${json(
    programmes.map(({ slug, code, short, name, area }) => ({ slug, code, short, name, area })),
  )}) as p(slug text, code text, short text, name text, area text)
  on conflict (university_id, degree, branch)
  do update set slug = excluded.slug, short_name = excluded.short_name, area = excluded.area;

  insert into public.syllabus_versions
    (programme_id, label, official_code, from_year, to_year, source_url, source_status, notes)
  select p.id, v.label, v.code, v."from", v."to", v.source,
    'Listed on the MAKAUT syllabus index on 23 December 2026',
    'Autonomous colleges may publish their own syllabus.'
  from jsonb_to_recordset(${json(
    versions.map(({ slug, label, code, from, to, source }) => ({
      slug,
      label,
      code,
      from,
      to,
      source,
    })),
  )}) as v(slug text, label text, code text, "from" int, "to" int, source text)
  join public.programmes p on p.slug = v.slug
  on conflict (programme_id, label) do update set official_code = excluded.official_code;
end $$;

create temporary table new_papers as
select v.id as version_id, x.semester, x.code, x.name, x.choice, x.sets
from jsonb_to_recordset(${json(
    papers.map(({ version, paper }) => ({
      slug: version.slug,
      label: version.label,
      semester: paper.semester,
      code: paper.code,
      name: paper.name,
      choice: paper.group,
      sets: paper.sets[version.slug],
    })),
  )}) as x(slug text, label text, semester int, code text, name text, choice text, sets jsonb)
join public.programmes p on p.slug = x.slug
join public.syllabus_versions v on v.programme_id = p.id and v.label = x.label;

insert into public.subjects (syllabus_version_id, semester, code, name, elective_group)
select version_id, semester, code, name, choice from new_papers
on conflict (syllabus_version_id, code) do nothing;

insert into public.question_sets (slug, title)
select slug, title from jsonb_to_recordset(${json(
    sets.map(({ slug, title }) => ({ slug, title })),
  )}) as x(slug text, title text);

insert into public.important_questions (set_id, position, marks, topic, prompt, answer, is_core)
select s.id, x.position, x.marks, x.topic, x.prompt, x.answer, x.core
from jsonb_to_recordset(${json(
    sets.flatMap((set) =>
      set.questions.map((question, i) => ({ set: set.slug, position: i + 1, ...question })),
    ),
  )}) as x("set" text, position int, marks int, topic text, prompt text, answer text, core boolean)
join public.question_sets s on s.slug = x."set";

insert into public.subject_question_sets (subject_id, set_id, position)
select sub.id, s.id, e.position
from new_papers n
join public.subjects sub on sub.syllabus_version_id = n.version_id and sub.code = n.code
cross join lateral jsonb_array_elements_text(n.sets) with ordinality as e(slug, position)
join public.question_sets s on s.slug = e.slug;

drop table new_papers;
`
  writeFileSync(output, sql)
  console.log(`Wrote ${(sql.length / 1024).toFixed(0)} KB to ${output.pathname.split('/').pop()}`)
}
