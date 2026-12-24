// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

/**
 * Keeps the platform fast with many records. How long each page takes with thousands of students
 * is measured by tests/load/pages.ts.
 */
let d: Database
let asha: string, bimal: string

beforeAll(async () => {
  d = await createDatabase()
  asha = await d.createUser('Asha')
  bimal = await d.createUser('Bimal')
  await d.onboard(asha)
  await d.onboard(bimal)
}, 60_000)
afterAll(() => d.close())

it('reading rules look the caller up once, and not again for every record', async () => {
  // A function in a rule that gets a column of the record is called for each record that the
  // database looks at. "(select private.has_role('admin'))" is called once for a request.
  const rules = await d.setup<{ rule: string; calls: string }>(
    `select tablename || ': ' || policyname as rule,
       (select string_agg(c[1], ', ') from regexp_matches(qual, 'private\\.\\w+\\([a-z_.]*\\)', 'g') c
         where c[1] !~ '\\(\\)$') as calls
     from pg_policies where schemaname = 'public' and cmd in ('SELECT', 'ALL')`,
  )
  expect(rules.length).toBeGreaterThan(60)
  expect(
    rules.filter(({ calls }) => calls).map(({ rule, calls }) => `${rule} calls ${calls}`),
  ).toEqual([
    // Compares one word with three others, without looking anything up.
    'curriculum_transitions: Everyone reads approved rules calls private.is_checked(verification)',
  ])
})

it('every reference to another table has an index', async () => {
  // Without it, deleting a record reads the whole table that refers to it.
  const missing = await d.setup<{ place: string }>(
    `select c.conrelid::regclass || ' (' || string_agg(a.attname, ', ') || ')' as place
     from pg_constraint c
       join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.contype = 'f' and c.connamespace = 'public'::regnamespace
       and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
         and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)
     group by c.oid, c.conrelid`,
  )
  expect(missing.map(({ place }) => place)).toEqual([])
})

it('the running total of the AI costs agrees with the requests', async () => {
  const begin = async (user: string) =>
    (
      await d.asService<{ r: { id?: number; error?: string } }>(
        `select begin_ai_request($1, $2, 'tutor', 'default', 1000) as r`,
        [user, randomUUID()],
      )
    )[0]!.r
  const finish = (id: number, state: string, cost: number) =>
    d.asService(`select finish_ai_request($1, $2, null, 9, 0, 9, $3, 9)`, [id, state, cost])
  const totals = async () => {
    const [row] = await d.setup<{ kept: string; counted: string }>(
      `select coalesce((select usd from private.ai_spending where month = private.month_of(now())), 0) as kept,
         (select coalesce(sum(cost_usd), 0) from ai_requests where private.month_of(created_at) = private.month_of(now())) as counted`,
    )
    return [Number(row!.kept), Number(row!.counted)]
  }
  await d.setup(
    `update ai_models set input_usd = 100, output_usd = 100, max_input_tokens = 0, max_output_tokens = 1000;`,
  )
  await d.setup(`update ai_limits set per_minute = 100, per_day = 100, monthly_budget_usd = 1`)

  // While a request is under way its highest possible price is counted: 0.20 dollars.
  const first = await begin(asha)
  expect(await totals()).toEqual([0.2, 0.2])
  await finish(first.id!, 'ok', 0.05)
  expect(await totals()).toEqual([0.05, 0.05])
  const second = await begin(bimal)
  await finish(second.id!, 'failed', 0)
  expect(await totals()).toEqual([0.05, 0.05])

  // Four more fit into the budget of one dollar, whoever asks. Then it is used up.
  for (const user of [asha, bimal, asha, bimal]) expect(await begin(user)).toHaveProperty('id')
  expect(await begin(asha)).toEqual({ error: 'budget' })
  expect(await totals()).toEqual([0.85, 0.85])

  // Money stays spent, also when the account that asked is deleted.
  const guest = await d.createUser('Guest')
  await d.setup(
    `insert into ai_requests (user_id, request_key, purpose, slot, provider, model, cost_usd)
     select $1, 'x' || n, 'tutor', 'default', 'openai', 'm', 0.01 from generate_series(1, 5) n`,
    [guest],
  )
  expect(await totals()).toEqual([0.9, 0.9])
  await d.setup('delete from auth.users where id = $1', [guest])
  expect(await totals()).toEqual([0.9, 0.9])

  // The next month starts from zero, and a free model needs no budget at all.
  await d.setup(`update private.ai_spending set month = month - interval '1 month'`)
  expect(await begin(asha)).toHaveProperty('id')
  await d.setup(`update private.ai_spending set usd = 5`)
  expect(await begin(asha)).toEqual({ error: 'budget' })
  await d.setup(`update ai_models set input_usd = 0, output_usd = 0`)
  expect(await begin(asha)).toHaveProperty('id')
})
