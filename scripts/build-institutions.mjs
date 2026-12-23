/**
 * Turns content/west-bengal/*.txt into one database migration.
 *
 *   node scripts/build-institutions.mjs           check the files and count what is in them
 *   node scripts/build-institutions.mjs --write   check them and write the migration
 *
 * The first lines of each file say where its records come from and what the columns mean. The
 * migration only adds records. MAKAUT is already in the database, with its own courses and
 * syllabi, so only the empty fields of that one record are filled.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const folder = new URL('../content/west-bengal/', import.meta.url)
const output = new URL(
  '../supabase/migrations/20261223001800_west_bengal_records.sql',
  import.meta.url,
)
const CHECKED_ON = '2026-12-23'
const problems = []

function read(file, columns) {
  const lines = readFileSync(new URL(file, folder), 'utf8')
    .replaceAll('\r', '')
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
  for (const line of lines) {
    const cells = line.split('|')
    if (cells.length !== columns) problems.push(`${file}: ${cells.length} columns in “${line}”`)
    if (line.includes('$')) problems.push(`${file}: a dollar sign in “${line}”`)
    if (/@|\b\d{10}\b/.test(line)) problems.push(`${file}: personal contact in “${line}”?`)
  }
  return lines.map((line) => line.split('|'))
}

/** Reads "3,7-9" as 3, 7, 8 and 9. */
const numbers = (text) =>
  text.split(',').flatMap((part) => {
    if (!part) return []
    const [first, last = first] = part.split('-').map(Number)
    return Array.from({ length: last - first + 1 }, (_, i) => first + i)
  })

function unique(file, values) {
  const seen = new Set()
  for (const value of values) {
    if (seen.has(value)) problems.push(`${file}: “${value}” appears twice`)
    seen.add(value)
  }
  return seen
}

const universities = read('universities.txt', 9)
const courses = read('courses.txt', 8)
const colleges = read('colleges.txt', 10)

const codes = unique(
  'universities.txt',
  universities.map(([code]) => code),
)
unique(
  'universities.txt',
  universities.map(([, slug]) => slug),
)
unique(
  'universities.txt',
  universities.map(([, , , short]) => short),
)
const known = new Map(courses.map(([number, university]) => [Number(number), university]))
unique(
  'courses.txt',
  courses.map(([number]) => number),
)
unique(
  'courses.txt',
  courses.map(([, university, degree, branch]) => [university, degree, branch].join(', ')),
)
unique(
  'colleges.txt',
  colleges.map(([code]) => code),
)
unique(
  'colleges.txt',
  colleges.map(([, university, name, district]) => [university, name, district].join(', ')),
)
for (const [code, , , , , , website, register] of universities) {
  if (!/^https?:\/\/[\w.-]+\//.test(website)) problems.push(`${code}: website “${website}”`)
  if (!['both', 'AISHE'].includes(register)) problems.push(`${code}: register “${register}”`)
}
for (const [number, university] of courses)
  if (!codes.has(university)) problems.push(`course ${number}: university “${university}”`)
let links = 0
for (const college of colleges) {
  const [code, university] = college
  if (!codes.has(university)) problems.push(`${code}: university “${university}”`)
  for (const number of numbers(college[9])) {
    links++
    if (known.get(number) !== university) problems.push(`${code}: course ${number}`)
  }
}
console.log(
  `${universities.length} universities, ${colleges.length} colleges, ${courses.length} courses, ${links} courses at colleges`,
)
if (problems.length) {
  console.error(problems.slice(0, 40).join('\n'))
  console.error(`${problems.length} problems. Nothing was written.`)
  process.exit(1)
}

const part = (n) => `split_part(line, '|', ${n})`
const lines = (rows) =>
  `string_to_table($records$${rows.map((row) => row.join('|')).join('\n')}$records$, E'\\n')`
const directory = `'AISHE, national directory of higher education', 'https://dashboard.aishe.gov.in/hedirectory/', date '${CHECKED_ON}', 'imported'`

const sql = `-- Made by scripts/build-institutions.mjs from content/west-bengal. Do not edit it by hand.
--
-- The universities of West Bengal from two official registers, and their colleges and courses from
-- the national directory of higher education (AISHE). The institutions report colleges and courses
-- themselves, so those records are marked "imported" and wait for a review.

insert into public.universities (directory_code, slug, name, short_name, kind, district, website,
    source_name, source_url, source_checked_on, verification, verified_at, notes)
  select ${part(1)}, ${part(2)}, ${part(3)}, ${part(4)}, ${part(5)}, ${part(6)}, ${part(7)},
    case when both_agree then 'University Grants Commission, list of universities' else 'AISHE, national directory of higher education' end,
    case when both_agree then 'https://www.ugc.gov.in/universitydetails/university' else 'https://dashboard.aishe.gov.in/hedirectory/' end,
    date '${CHECKED_ON}',
    case when both_agree then 'verified' else 'imported' end::public.verification,
    case when both_agree then timestamptz '${CHECKED_ON} 12:00+05:30' end,
    trim(case when both_agree then 'The national directory AISHE lists it too. ' else '' end || ${part(9)})
  from (select line, ${part(8)} = 'both' as both_agree from ${lines(universities)} line) x
  on conflict (short_name) do update set directory_code = excluded.directory_code, slug = excluded.slug,
    kind = excluded.kind, district = excluded.district, website = excluded.website,
    source_name = excluded.source_name, source_url = excluded.source_url,
    source_checked_on = excluded.source_checked_on, verification = excluded.verification,
    verified_at = excluded.verified_at, notes = excluded.notes;

-- These helpers exist only while the migration runs.
create temporary table listed_courses as
  select ${part(1)}::int as number, u.id as university_id, ${part(3)} as degree, ${part(4)} as branch,
    ${part(5)} as level, ${part(6)} as term_kind, ${part(7)} as regulator, ${part(8)} as notes
  from ${lines(courses)} line
  join public.universities u on u.directory_code = ${part(2)};
create temporary table listed_colleges as
  select ${part(1)} as code, u.id as university_id, ${part(3)} as name, ${part(4)} as district,
    ${part(5)} as kind, ${part(6)} as management, ${part(7)} as website,
    nullif(${part(8)}, '')::int as founded, ${part(9)} as notes, ${part(10)} as courses
  from ${lines(colleges)} line
  join public.universities u on u.directory_code = ${part(2)};

insert into public.programmes (university_id, degree, branch, level, term_kind, regulator, notes, semesters,
    source_name, source_url, source_checked_on, verification)
  select university_id, degree, branch, level, term_kind, regulator, notes, null, ${directory}
  from listed_courses order by number
  on conflict (university_id, degree, branch) do nothing;
create temporary table course_numbers as
  select l.number, p.id from listed_courses l join public.programmes p using (university_id, degree, branch);
create unique index on course_numbers (number);
analyze course_numbers;
insert into public.institutions (directory_code, university_id, name, district, kind, management, website,
    founded, notes, source_name, source_url, source_checked_on, verification)
  select code, university_id, name, district, kind, management, website, founded, notes, ${directory}
  from listed_colleges
  on conflict do nothing;
insert into public.institution_programmes (institution_id, programme_id)
  select i.id, p.id
  from listed_colleges c
  join public.institutions i on i.directory_code = c.code
  cross join lateral regexp_split_to_table(c.courses, ',') part
  cross join lateral generate_series(split_part(part, '-', 1)::int,
    coalesce(nullif(split_part(part, '-', 2), ''), split_part(part, '-', 1))::int) n
  join course_numbers p on p.number = n
  where c.courses <> ''
  on conflict do nothing;
`
if (process.argv.includes('--write')) {
  writeFileSync(output, sql)
  console.log(`Wrote ${output.pathname.split('/').at(-1)}, ${Math.round(sql.length / 1024)} KB`)
}
