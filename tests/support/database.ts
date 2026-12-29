import { PGlite, type Transaction } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { vector } from '@electric-sql/pglite-pgvector'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

/**
 * A real PostgreSQL database running inside the test process, with the project's own
 * migrations applied. The few lines below stand in for what Supabase provides: its roles,
 * the auth and storage tables, auth.uid() and auth.jwt().
 */
const supabaseStandIn = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role authenticator nologin;
  create schema extensions; create schema auth; create schema storage;
  create extension pgcrypto with schema extensions;
  grant usage on schema extensions, auth, storage to anon, authenticated, service_role;
  -- Supabase opens new objects to every API role by default. Copying that keeps the tests honest.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique,
    encrypted_password text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(),
    email_confirmed_at timestamptz default now(), last_sign_in_at timestamptz default now(), recovery_sent_at timestamptz);
  create table auth.sessions (id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users on delete cascade, created_at timestamptz default now(),
    updated_at timestamptz default now(), refreshed_at timestamp, not_after timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select jsonb_build_object('sub', auth.uid(), 'aal', nullif(current_setting('request.jwt.claim.aal', true), ''),
      'session_id', nullif(current_setting('request.jwt.claim.session_id', true), '')) $$;
  create type auth.factor_status as enum ('unverified', 'verified');
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
    friendly_name text, status auth.factor_status not null default 'unverified', secret text,
    created_at timestamptz default now(), updated_at timestamptz default now());
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets,
    name text, owner uuid default auth.uid(), metadata jsonb, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`

/** The live database collects these numbers by itself. Without them it chooses slow plans. */
const collectStatistics = 'analyze'

export type Row = Record<string, unknown>
type Web = 'reads' | 'writes'
export type Database = Awaited<ReturnType<typeof createDatabase>>

const extensions = { vector, pg_trgm, pgcrypto }

/** Applies the migrations and keeps a snapshot, until a migration changes. Returns its place. */
export async function prepareSnapshot() {
  const folder = join(process.cwd(), 'supabase/migrations')
  const files = readdirSync(folder).sort()
  const sql = files.map((file) => readFileSync(join(folder, file), 'utf8'))
  const hash = createHash('sha256')
    .update(supabaseStandIn)
    .update(sql.join(''))
    .update(collectStatistics)
    .digest('hex')
  const cache = join(process.cwd(), 'node_modules/.cache/test-database')
  const snapshot = join(cache, `${hash.slice(0, 16)}.tar`)
  if (existsSync(snapshot)) return snapshot
  const db = await PGlite.create({ extensions })
  await db.exec(supabaseStandIn)
  for (const [index, file] of files.entries()) {
    try {
      await db.exec(sql[index]!)
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`, { cause: error })
    }
  }
  await db.exec(collectStatistics)
  mkdirSync(cache, { recursive: true })
  // Renamed at the end, so that nobody ever reads half a file.
  const draft = `${snapshot}.${process.pid}`
  writeFileSync(draft, Buffer.from(await (await db.dumpDataDir('none')).arrayBuffer()))
  renameSync(draft, snapshot)
  await db.close()
  // The last few are kept for switching between branches.
  const age = (file: string) => statSync(join(cache, file)).mtimeMs
  const old = readdirSync(cache).sort((a, b) => age(b) - age(a))
  for (const file of old.slice(4)) rmSync(join(cache, file), { force: true })
  return snapshot
}

export async function createDatabase() {
  const snapshot = readFileSync(await prepareSnapshot())
  const db = await PGlite.create({ extensions, loadDataDir: new Blob([snapshot]) })

  /** What the web API does before a request. One that only reads cannot write anything. */
  async function beforeRequest(tx: Transaction, web: Web) {
    if (web === 'reads') await tx.exec('set transaction read only')
    await tx.exec('select public.count_request()')
  }

  /** What the token of a person says, and the role that the web API takes for them. */
  async function claim(tx: Transaction, user: string | null, level: string, login = '') {
    await tx.query(
      `select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.aal', $2, true),
         set_config('request.jwt.claim.session_id', $3, true)`,
      [user ?? '', user ? level : '', login],
    )
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
  }
  /** A login as the sign-in service keeps it. Accounts that do not exist cannot have one. */
  async function logIn(user: string) {
    const [row] = await setup<{ id: string }>(
      'insert into auth.sessions (user_id) select id from auth.users where id = $1 returning id',
      [user],
    )
    return row?.id
  }

  /**
   * Runs SQL exactly as the public API would for this user: same role, same RLS. The level
   * "aal2" means the code from an authenticator app was entered, "aal1" only the password.
   * Without a login of its own, the person logs in for this one request.
   */
  async function as<T = Row>(
    user: string | null,
    sql: string,
    params: unknown[] = [],
    level: 'aal1' | 'aal2' = 'aal2',
    web?: Web,
    login?: string,
  ) {
    const own = user && !login ? await logIn(user) : undefined
    try {
      return await db.transaction(async (tx) => {
        await claim(tx, user, level, login ?? own)
        if (web) await beforeRequest(tx, web)
        return (await tx.query<T>(sql, params)).rows
      })
    } finally {
      if (own) await setup('delete from auth.sessions where id = $1', [own])
    }
  }
  async function asService<T = Row>(sql: string, params: unknown[] = [], web?: Web) {
    return db.transaction(async (tx) => {
      await tx.exec('set local role service_role')
      if (web) await beforeRequest(tx, web)
      return (await tx.query<T>(sql, params)).rows
    })
  }
  /** Unrestricted access, for arranging test data. */
  async function setup<T = Row>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows
  }

  async function createUser(name: string, roles: string[] = []) {
    const [user] = await setup<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
      [`${name.toLowerCase()}@example.test`, { full_name: name }],
    )
    for (const role of roles) {
      await setup('insert into public.user_roles (user_id, role) values ($1, $2)', [user!.id, role])
    }
    return user!.id
  }

  /** Makes this account the owner, as the backend does for the address in its settings. */
  async function makeOwner(user: string) {
    const [row] = await setup<{ email: string }>('select email from auth.users where id = $1', [
      user,
    ])
    await asService('select sync_owner($1)', [row!.email])
  }

  /** Completes onboarding for CSE (AI & ML) with the subjects that have units, and returns their ids by code. */
  async function onboard(user: string, options: { memory?: boolean } = {}) {
    const [programme] = await setup<{ id: string }>(
      `select id from public.programmes where slug = 'cse-aiml'`,
    )
    const subjects = await setup<{ id: string; code: string }>(
      `select s.id, s.code from public.subjects s join public.syllabus_versions v on v.id = s.syllabus_version_id
       where v.programme_id = $1 and exists (select 1 from public.units u where u.subject_id = s.id)`,
      [programme!.id],
    )
    await as(
      user,
      `select public.save_academic_profile('Test Student', $1, 'Test College', 2025, 3, $2, 'en', 'standard', true, $3)`,
      [programme!.id, subjects.map((s) => s.id), options.memory ?? false],
    )
    return Object.fromEntries(subjects.map((s) => [s.code, s.id])) as Record<string, string>
  }

  return {
    db,
    as,
    asService,
    claim,
    logIn,
    setup,
    createUser,
    makeOwner,
    onboard,
    close: () => db.close(),
  }
}
