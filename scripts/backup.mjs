// Saves all records of the live database in one encrypted file on this computer, and proves that
// the file can be restored. The free plan of Supabase makes no backups. See docs/BACKUP_AND_RECOVERY.md.
//
// Usage: npm run backup              saves, and tests the new file
//        npm run backup -- check     tests the newest file again
//        npm run backup -- sql       writes the file that fills an empty database again
//
// Without BACKUP_PASSWORD only this Windows account on this computer can open the file. Password
// hashes, authenticator secrets and login sessions are never saved.
import { execFileSync } from 'node:child_process'
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { createDatabase } from '../tests/support/database.ts'

const folder = process.env.BACKUP_FOLDER ?? join(homedir(), 'ShikkhaSetu-backups')
const ROWS = 15_000
/** Counters and pauses that are out of date after some minutes. */
const passing = ['private.action_counts', 'private.ai_rests']
const people = `select id, email, raw_user_meta_data, created_at, email_confirmed_at, last_sign_in_at from auth.users`

// Reading ------------------------------------------------------------------------------------

/** Asks the live database something. The transaction is read-only, so nothing can change. */
function ask(sql) {
  const place = mkdtempSync(join(tmpdir(), 'backup-'))
  try {
    writeFileSync(join(place, 'question.sql'), sql)
    const text = execFileSync(
      process.env.SUPABASE_CLI ?? 'npx supabase',
      ['db', 'query', '--remote', '--read-only', '--output-format', 'json', '--file'].concat(
        `"${join(place, 'question.sql')}"`,
      ),
      {
        encoding: 'utf8',
        maxBuffer: 1e9,
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    return JSON.parse(text.slice(text.indexOf('{'))).rows
  } finally {
    rmSync(place, { recursive: true })
  }
}

const tablesOf = `select n.nspname || '.' || c.relname as name, greatest(c.reltuples, 0)::int as rows,
    (select json_agg(quote_ident(attname) order by attnum) from pg_attribute
      where attrelid = c.oid and attnum > 0 and not attisdropped and attgenerated = '') as columns,
    (select attname from pg_attribute where attrelid = c.oid and attidentity <> '') as counter
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind = 'r' order by 1`
/** Every record of a table as text, always written in the same way. */
const recordsOf = ({ name, columns }, page = '') =>
  `select coalesce(jsonb_agg(to_jsonb(t)), '[]') as records from (select ${columns.join(', ')} from ${name}${page}) t`

function save() {
  const tables = ask(tablesOf).filter(({ name }) => !passing.includes(name))
  const small = tables.filter(({ rows }) => rows < 2000)
  // One question for all small tables, so that their records belong to the same moment.
  const [first] = ask(
    `select jsonb_build_array(${small.map((table) => `(${recordsOf(table)})`).join(', ')}) as records,
       (select jsonb_agg(to_jsonb(p)) from (${people}) p) as people,
       (select max(version) from supabase_migrations.schema_migrations) as version`,
  )
  small.forEach((table, i) => (table.records = first.records[i]))
  for (const table of tables.filter(({ records }) => !records)) {
    table.records = []
    for (let from = 0; ; from += ROWS) {
      const page = ` order by ctid limit ${ROWS} offset ${from}`
      const [row] = ask(`${recordsOf(table, page)}`)
      table.records.push(...row.records)
      if (row.records.length < ROWS) break
    }
  }
  return { at: new Date().toISOString(), version: first.version, people: first.people, tables }
}

// The file -----------------------------------------------------------------------------------

/** Windows keeps the key that protects these bytes, and gives it only to the same account. */
const windows = (action, bytes) =>
  Buffer.from(
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Add-Type -AssemblyName System.Security
         $bytes = [Convert]::FromBase64String([Console]::In.ReadLine())
         [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${action}($bytes, $null, 'CurrentUser'))`,
      ],
      { input: `${bytes.toString('base64')}\n`, encoding: 'utf8' },
    ),
    'base64',
  )
const fromPassword = (salt) => scryptSync(process.env.BACKUP_PASSWORD, salt, 32, { N: 16384 })

function write(content) {
  mkdirSync(folder, { recursive: true })
  const file = join(folder, `${content.at.slice(0, 16).replace(/[T:]/g, '-')}.backup`)
  const hasPassword = Boolean(process.env.BACKUP_PASSWORD)
  if (!hasPassword && process.platform !== 'win32')
    throw new Error('Set BACKUP_PASSWORD to a long password first. It is needed to open the file.')
  const salt = randomBytes(hasPassword ? 16 : 32)
  const key = hasPassword ? fromPassword(salt) : salt
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(content))), cipher.final()])
  const head = {
    hasPassword,
    key: (hasPassword ? salt : windows('Protect', key)).toString('base64'),
    nonce: nonce.toString('base64'),
    seal: cipher.getAuthTag().toString('base64'),
  }
  writeFileSync(file, Buffer.concat([Buffer.from(`${JSON.stringify(head)}\n`), body]))
  return file
}

function read(file) {
  const bytes = readFileSync(file)
  const end = bytes.indexOf('\n')
  const head = JSON.parse(bytes.subarray(0, end).toString())
  const part = (name) => Buffer.from(head[name], 'base64')
  if (head.hasPassword && !process.env.BACKUP_PASSWORD)
    throw new Error('This file needs BACKUP_PASSWORD.')
  const key = head.hasPassword ? fromPassword(part('key')) : windows('Unprotect', part('key'))
  const cipher = createDecipheriv('aes-256-gcm', key, part('nonce'))
  // A file that was damaged or changed is refused here.
  cipher.setAuthTag(part('seal'))
  const body = Buffer.concat([cipher.update(bytes.subarray(end + 1)), cipher.final()])
  return JSON.parse(gunzipSync(body).toString())
}

function newest() {
  const file = readdirSync(folder)
    .filter((name) => name.endsWith('.backup'))
    .sort()
    .at(-1)
  if (!file) throw new Error(`There is no backup in ${folder} yet.`)
  return join(folder, file)
}

// Restoring ----------------------------------------------------------------------------------

const quote = (value) => `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`

/** The commands that fill a database which has all migrations, but only their records. */
function* restore({ people, tables }) {
  // Without triggers and links between tables, so the order does not matter.
  yield `set session_replication_role = replica; set timezone = 'UTC';`
  yield `truncate ${tables.map(({ name }) => name).join(', ')} cascade;`
  yield `insert into auth.users (id, email, raw_user_meta_data, created_at, email_confirmed_at, last_sign_in_at)
    select id, email, raw_user_meta_data, created_at, email_confirmed_at, last_sign_in_at
    from jsonb_populate_recordset(null::auth.users, ${quote(people ?? [])});`
  for (const { name, columns, counter, records } of tables) {
    for (let from = 0; from < records.length; from += 5000)
      yield `insert into ${name} (${columns.join(', ')}) overriding system value select ${columns.join(', ')}
        from jsonb_populate_recordset(null::${name}, ${quote(records.slice(from, from + 5000))});`
    if (counter && records.length)
      yield `select setval(pg_get_serial_sequence('${name}', '${counter}'), max(${counter})) from ${name};`
  }
  yield 'set session_replication_role = default;'
}

/** The same value with the names in a fixed order, because each program writes them in its own. */
const inOrder = (value) =>
  value === null || typeof value !== 'object'
    ? value
    : Array.isArray(value)
      ? value.map(inOrder)
      : Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([name, part]) => [name, inOrder(part)]),
        )

/** Restores into an empty test database and compares every single record. */
async function check(file) {
  const content = read(file)
  const { db, close } = await createDatabase()
  try {
    for (const command of restore(content)) await db.exec(command)
    let records = 0
    for (const table of content.tables) {
      const { rows } = await db.query(recordsOf(table))
      const same = (list) => list.map((row) => JSON.stringify(inOrder(row))).sort()
      const [then, now] = [same(table.records), same(rows[0].records)]
      if (then.length !== now.length || then.some((row, i) => row !== now[i]))
        throw new Error(`${table.name} is different after restoring.`)
      records += now.length
    }
    const { rows } = await db.query('select count(*)::int as n from auth.users')
    if (rows[0].n !== (content.people ?? []).length) throw new Error('Accounts are missing.')
    console.log(
      `Restored and compared: ${records} records in ${content.tables.length} tables, ${rows[0].n} accounts. Saved on ${content.at}.`,
    )
  } finally {
    await close()
  }
}

const [wish = 'save'] = process.argv.slice(2)
if (wish === 'save') {
  const file = write(save())
  console.log(`Saved: ${file}`)
  await check(file)
} else if (wish === 'check') await check(newest())
else if (wish === 'sql') {
  const file = newest().replace(/backup$/, 'sql')
  writeFileSync(file, [...restore(read(newest()))].join('\n'))
  console.log(
    `${file}\nThis file is NOT encrypted and contains personal data. Delete it after use.`,
  )
} else throw new Error('Use: npm run backup -- [save | check | sql]')
