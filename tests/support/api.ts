/**
 * TEST ONLY. A small stand-in for Supabase's web API on top of the test database, so tests
 * can run the real supabase-js client, the real SQL rules and the real backend functions
 * without an account. It understands only the requests this project makes.
 */
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@supabase/supabase-js'
import { handler as account } from '../../supabase/functions/account/handler.ts'
import { handler as assist } from '../../supabase/functions/assist/handler.ts'
import { handler as ingest } from '../../supabase/functions/ingest/handler.ts'
import { handler as jobs } from '../../supabase/functions/jobs/handler.ts'
import { handler as news } from '../../supabase/functions/news/handler.ts'
import { handler as tutor } from '../../supabase/functions/tutor/handler.ts'
import { handler as voice } from '../../supabase/functions/voice/handler.ts'
import type { Context, Handler } from '../../supabase/functions/_shared/http.ts'
import type { Provider } from '../../supabase/functions/_shared/provider.ts'
import type { Database } from './database.ts'
import { totpCode, totpSecret } from './totp.ts'
import { fakeWebsites } from './website.ts'

export const SECRET = 'test-backend-key'
export const PUBLIC = 'test-public-key'
const functions: Record<string, Handler> = { account, assist, ingest, jobs, news, tutor, voice }
const name = (value: string) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error(`Unsupported name: ${value}`)
  return `"${value}"`
}
const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined || status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

/** Passwords are kept only as a bcrypt hash, like in the real service. This one is quick to make. */
export const hash = (password: string) =>
  `extensions.crypt(${password}, extensions.gen_salt('bf', 4))`

export function createApi(d: Database, provider: Provider | null, url = 'http://test.local') {
  type Level = 'aal1' | 'aal2'
  /** Who signed in, on which device (a row of auth.sessions), how completely and when. */
  type Session = { id: string; device: string; level: Level; since: number }
  /** By access token and by refresh token. */
  const sessions = new Map<string, Session>()
  const files = new Map<string, { bytes: ArrayBuffer; type: string }>()
  const background: Promise<unknown>[] = []
  const websites = fakeWebsites()
  let googleEnabled = false
  let passwordLevel: Level = 'aal1'
  /** How long ago the password was entered, for tests about old sessions. */
  let passwordAge = 0

  type Caller = Session | null | 'service'
  const run = (user: Caller, sql: string, params: unknown[] = [], web?: 'reads' | 'writes') =>
    user === 'service'
      ? d.asService(sql, params, web)
      : d.as(user?.id ?? null, sql, params, user?.level, web, user?.device)

  const types = new Map<string, string>()
  /** The type of a column. Comparing in this type lets the database use its indexes. */
  async function typeOf(table: string, column: string) {
    const key = `${table}.${column}`
    if (!types.has(key)) {
      const [row] = await d.setup<{ type: string }>(
        `select format_type(atttypid, atttypmod) as type from pg_attribute
         where attrelid = $1::regclass and attname = $2`,
        [table, column],
      )
      types.set(key, row?.type ?? 'text')
    }
    return types.get(key)!
  }
  /** Turns ?status=eq.open&order=created_at.desc into SQL. */
  async function conditions(query: URLSearchParams, params: unknown[], table: string) {
    const where: string[] = []
    const compare: Record<string, string> = {
      eq: '=',
      neq: '<>',
      gt: '>',
      gte: '>=',
      lt: '<',
      lte: '<=',
      ilike: 'ilike',
    }
    for (const [key, raw] of query) {
      if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(key)) continue
      const negated = raw.startsWith('not.')
      const [operator, ...rest] = (negated ? raw.slice(4) : raw).split('.')
      const value = rest.join('.')
      let sql: string
      if (operator === 'is') sql = `${name(key)} is ${value === 'null' ? 'null' : value === 'true'}`
      else if (operator === 'in') {
        const list = value.slice(1, -1)
        const values = list ? list.split(',').map((v) => v.replace(/^"|"$/g, '')) : []
        params.push(values)
        sql = `${name(key)} = any ($${params.length}::${await typeOf(table, key)}[])`
      } else if (operator && compare[operator]) {
        params.push(operator === 'ilike' ? value.replaceAll('*', '%') : value)
        sql = `${name(key)} ${compare[operator]} $${params.length}`
      } else throw new Error(`Unsupported filter: ${key}=${raw}`)
      where.push(negated ? `not (${sql})` : sql)
    }
    return where.length ? ` where ${where.join(' and ')}` : ''
  }
  /** Also reads the rows of a connected table, such as "id, universities (short_name)". */
  async function columns(query: URLSearchParams, table: string) {
    const parts = (query.get('select') ?? '*').match(/[^,(]+(\([^)]*\))?/g) ?? []
    const list = parts.map(async (part) => {
      const [, other, inner] = /^\s*(\w+)\s*\((.*)\)$/.exec(part) ?? []
      if (!other) return part.trim() === '*' ? `${table}.*` : `${table}.${name(part.trim())}`
      const cells = inner!.split(',').map((c) => (c.trim() === '*' ? 'o.*' : `o.${name(c.trim())}`))
      const [key] = await d.setup<{ is_one: boolean; column: string }>(
        `select conrelid = $1::regclass as is_one, (select attname from pg_attribute
             where attrelid = conrelid and attnum = conkey[1]) as column
           from pg_constraint where contype = 'f' and cardinality(conkey) = 1
             and (conrelid, confrelid) in (($1::regclass, $2::regclass), ($2::regclass, $1::regclass))`,
        [table, name(other)],
      )
      const link = key!.is_one ? `o.id = ${table}.${key!.column}` : `o.${key!.column} = ${table}.id`
      const rows = `(select ${cells.join(', ')} from ${name(other)} o where ${link}) r`
      const value = key!.is_one ? 'row_to_json(r)' : "coalesce(json_agg(r), '[]')"
      return `(select ${value} from ${rows}) as ${name(other)}`
    })
    return (await Promise.all(list)).join(', ')
  }

  async function rest(request: Request, path: string, query: URLSearchParams, user: Caller) {
    const prefer = request.headers.get('prefer') ?? ''
    const params: unknown[] = []

    if (path.startsWith('rpc/')) {
      const call = path.slice(4)
      const args = (await request.json()) as Record<string, unknown>
      type Info = { types: Record<string, string>; many: boolean; writes: boolean }
      const [info] = await d.setup<Info>(
        `select proretset as many, provolatile = 'v' as writes, (select coalesce(json_object_agg(n, format_type(t, null)), '{}')
           from unnest(proargnames[1:pronargs], proargtypes::oid[]) as x(n, t)) as types
         from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`,
        [call],
      )
      if (!info) return reply(404, { code: 'PGRST202', message: `No function ${call}` })
      const names = Object.keys(args)
      const list = names.map((n) => `${name(n)} => x.${name(n)}`).join(', ')
      const shape = names.map((n) => `${name(n)} ${info.types[n]}`).join(', ')
      const from = names.length ? `json_to_record($1::json) as x(${shape})` : ''
      if (names.length) params.push(JSON.stringify(args))
      const sql = info.many
        ? `select coalesce(json_agg(r), '[]') as result from ${from ? `${from}, lateral ` : ''}${name(call)}(${list}) r`
        : `select to_json(${name(call)}(${list})) as result${from ? ` from ${from}` : ''}`
      const [row] = await run(user, sql, params, info.writes ? 'writes' : 'reads')
      return reply(200, row!.result ?? null)
    }

    const table = name(path)
    if (request.method === 'GET' || request.method === 'HEAD') {
      const where = await conditions(query, params, table)
      const order = (query.get('order') ?? '')
        .split(',')
        .filter(Boolean)
        .map((item) => {
          const [column, ...options] = item.split('.')
          return `${name(column!)} ${options.includes('desc') ? 'desc' : 'asc'}${options.includes('nullslast') ? ' nulls last' : ''}`
        })
      const page = `${order.length ? ` order by ${order.join(', ')}` : ''} limit ${Number(query.get('limit') ?? 1000)} offset ${Number(query.get('offset') ?? 0)}`
      const [row] = await run(
        user,
        `select (select coalesce(json_agg(t), '[]') from (select ${await columns(query, table)} from ${table}${where}${page}) t) as rows${
          prefer.includes('count=exact')
            ? `, (select count(*)::int from ${table}${where}) as total`
            : ''
        }`,
        params,
        'reads',
      )
      const rows = row!.rows as unknown[]
      if (request.headers.get('accept')?.includes('pgrst.object')) {
        return rows.length === 1
          ? reply(200, rows[0])
          : reply(406, {
              code: 'PGRST116',
              message: 'Expected one row',
              details: `The result contains ${rows.length} rows`,
            })
      }
      return reply(200, request.method === 'HEAD' ? undefined : rows, {
        'Content-Range': `0-${rows.length}/${row!.total ?? '*'}`,
      })
    }

    let sql: string
    if (request.method === 'DELETE')
      sql = `delete from ${table}${await conditions(query, params, table)}`
    else {
      const body = await request.json()
      const fields = Object.keys(Array.isArray(body) ? body[0] : body).map(name)
      params.push(JSON.stringify(Array.isArray(body) ? body : [body]))
      const source = `json_populate_recordset(null::${table}, $1::json)`
      if (request.method === 'PATCH') {
        sql = `update ${table} set ${fields.map((f) => `${f} = (select ${f} from ${source})`).join(', ')}${await conditions(query, params, table)}`
      } else {
        sql = `insert into ${table} (${fields.join(', ')}) select ${fields.join(', ')} from ${source}`
        if (prefer.includes('merge-duplicates')) {
          const [key] = await d.setup<{ cols: string }>(
            `select string_agg(quote_ident(a.attname), ', ') as cols from pg_index i
             join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
             where i.indrelid = $1::regclass and i.indisprimary`,
            [`public.${table}`],
          )
          sql += ` on conflict (${key!.cols}) do update set ${fields.map((f) => `${f} = excluded.${f}`).join(', ')}`
        }
      }
    }
    if (!prefer.includes('return=representation')) {
      await run(user, sql, params, 'writes')
      return reply(request.method === 'POST' ? 201 : 204)
    }
    const [row] = await run(
      user,
      `with changed as (${sql} returning ${await columns(query, table)}) select coalesce(json_agg(changed), '[]') as rows from changed`,
      params,
      'writes',
    )
    const rows = row!.rows as unknown[]
    if (!request.headers.get('accept')?.includes('pgrst.object')) return reply(200, rows)
    return rows.length === 1
      ? reply(200, rows[0])
      : reply(406, { code: 'PGRST116', message: 'Expected one row' })
  }

  async function auth(request: Request, path: string, query: URLSearchParams, user: Caller) {
    const describe = async (id: string) => {
      const [row] = await d.setup<Record<string, unknown>>(
        'select id, email, raw_user_meta_data, created_at, last_sign_in_at, email_confirmed_at from auth.users where id = $1',
        [id],
      )
      const factors = await d.setup(
        `select id, friendly_name, status, 'totp' as factor_type, created_at, updated_at
         from auth.mfa_factors where user_id = $1`,
        [id],
      )
      return (
        row && {
          ...row,
          factors,
          aud: 'authenticated',
          role: 'authenticated',
          app_metadata: { provider: 'email' },
          user_metadata: row.raw_user_meta_data,
          identities: [{}],
        }
      )
    }
    const isOpen = async (known?: Session) =>
      (await d.setup('select 1 from auth.sessions where id = $1', [known?.device ?? null])).length >
      0
    const session = async (
      id: string,
      level: Level = 'aal1',
      since = Date.now(),
      device?: string,
    ) => {
      const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
      const expires = Math.floor(Date.now() / 1000) + 3600
      const token = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: id, exp: expires, aal: level, amr: [{ method: 'password', timestamp: Math.floor(since / 1000) }], jti: randomUUID() })}.test`
      const refresh = randomUUID()
      if (!device) {
        const sql = 'insert into auth.sessions (user_id) values ($1) returning id'
        device = (await d.setup<{ id: string }>(sql, [id]))[0]!.id
      }
      sessions.set(token, { id, device, level, since })
      sessions.set(refresh, { id, device, level, since })
      return {
        access_token: token,
        refresh_token: refresh,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: expires,
        user: await describe(id),
      }
    }
    const body =
      request.method === 'GET' || request.method === 'DELETE'
        ? {}
        : await request.json().catch(() => ({}))
    if (path === 'settings') return reply(200, { external: { email: true, google: googleEnabled } })
    if (path === 'signup') {
      const [taken] = await d.setup('select 1 from auth.users where email = $1', [body.email])
      if (taken)
        return reply(422, {
          code: 422,
          error_code: 'user_already_exists',
          msg: 'User already registered',
        })
      try {
        const [row] = await d.setup<{ id: string }>(
          `insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, ${hash('$2')}, $3) returning id`,
          [body.email, body.password, body.data ?? {}],
        )
        return reply(200, await session(row!.id))
      } catch {
        return reply(500, {
          code: 500,
          error_code: 'unexpected_failure',
          msg: 'Database error saving new user',
        })
      }
    }
    if (path === 'token' && query.get('grant_type') === 'password') {
      const [row] = await d.setup<{ id: string }>(
        'select id from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)',
        [body.email, body.password],
      )
      return row
        ? reply(200, await session(row.id, passwordLevel, Date.now() - passwordAge))
        : reply(400, {
            code: 400,
            error_code: 'invalid_credentials',
            msg: 'Invalid login credentials',
          })
    }
    if (path === 'token') {
      const known = sessions.get(body.refresh_token)
      const [factor] = await d.setup(
        `select 1 from auth.mfa_factors where user_id = $1 and status = 'verified'`,
        [known?.id ?? null],
      )
      return known && (await isOpen(known))
        ? reply(
            200,
            await session(known.id, factor ? known.level : 'aal1', known.since, known.device),
          )
        : reply(400, {
            code: 400,
            error_code: 'refresh_token_not_found',
            msg: 'Invalid Refresh Token',
          })
    }
    if (path === 'recover') {
      await d.setup('update auth.users set recovery_sent_at = now() where email = $1', [body.email])
      return reply(200, {})
    }
    if (path === 'logout' && user && user !== 'service') {
      await d.setup(
        `delete from auth.sessions where user_id = $1 and
           case $3::text when 'local' then id = $2::uuid when 'others' then id <> $2::uuid else true end`,
        [user.id, user.device, query.get('scope') ?? 'global'],
      )
      return reply(204)
    }
    if (path === 'user' && user && user !== 'service') {
      if (!(await isOpen(user)))
        return reply(403, {
          code: 403,
          error_code: 'session_not_found',
          msg: 'Session from session_id claim in JWT does not exist',
        })
      if (request.method === 'PUT' && body.password)
        await d.setup(`update auth.users set encrypted_password = ${hash('$1')} where id = $2`, [
          body.password,
          user.id,
        ])
      return reply(200, await describe(user.id))
    }
    if (path.startsWith('factors') && user && user !== 'service') {
      const [, id, action] = path.split('/')
      if (!id) {
        const secret = totpSecret()
        const [row] = await d.setup<{ id: string }>(
          'insert into auth.mfa_factors (user_id, friendly_name, secret) values ($1, $2, $3) returning id',
          [user.id, body.friendly_name, secret],
        )
        return reply(200, {
          id: row!.id,
          type: 'totp',
          friendly_name: body.friendly_name,
          totp: {
            qr_code:
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h9v9H0z"/></svg>',
            secret,
            uri: `otpauth://totp/test?secret=${secret}`,
          },
        })
      }
      if (action === 'challenge')
        return reply(200, { id: randomUUID(), type: 'totp', expires_at: Date.now() / 1000 + 300 })
      if (action === 'verify') {
        const [factor] = await d.setup<{ secret: string }>(
          'select secret from auth.mfa_factors where id = $1 and user_id = $2',
          [id, user.id],
        )
        if (!factor || totpCode(factor.secret) !== body.code)
          return reply(422, {
            code: 422,
            error_code: 'mfa_verification_failed',
            msg: 'Invalid TOTP code entered',
          })
        await d.setup(`update auth.mfa_factors set status = 'verified' where id = $1`, [id])
        return reply(200, await session(user.id, 'aal2', Date.now(), user.device))
      }
      if (request.method === 'DELETE') {
        await d.setup('delete from auth.mfa_factors where id = $1 and user_id = $2', [id, user.id])
        return reply(200, { id })
      }
    }
    if (path.startsWith('admin/users/') && user === 'service') {
      const [, , id, factors, factor] = path.split('/')
      if (factors) {
        if (request.method === 'GET') return reply(200, (await describe(id!))?.factors ?? [])
        await d.setup('delete from auth.mfa_factors where id = $1 and user_id = $2', [factor, id])
        return reply(200, { id: factor })
      }
      if (request.method === 'GET') {
        const found = await describe(id!)
        return found ? reply(200, found) : reply(404, { code: 404, msg: 'User not found' })
      }
      if (request.method === 'PUT') {
        if (body.email_confirm)
          await d.setup('update auth.users set email_confirmed_at = now() where id = $1', [id])
        return reply(200, await describe(id!))
      }
      await d.setup('delete from auth.users where id = $1', [id])
      return reply(200, {})
    }
    return reply(401, { code: 401, error_code: 'no_authorization', msg: 'Not signed in' })
  }

  async function storage(request: Request, path: string, user: Caller) {
    const [action, ...rest] = path.replace(/^object\//, '').split('/')
    if (action === 'list') {
      const { prefix, limit = 100, offset = 0 } = await request.json()
      const rows = await run(
        user,
        `select name from storage.objects where bucket_id = $1 and name like $2 || '/%'`,
        [rest[0], prefix],
      )
      // Like the real service: files have an id, and folders appear once, without an id.
      const items = new Map<string, string | null>()
      for (const row of rows) {
        const [item, deeper] = String(row.name)
          .slice(prefix.length + 1)
          .split('/')
        items.set(item!, deeper === undefined ? randomUUID() : null)
      }
      return reply(
        200,
        [...items].slice(offset, offset + limit).map(([name, id]) => ({ name, id })),
      )
    }
    if (action === 'sign') {
      const [bucket, ...parts] = rest
      const key = `${bucket}/${parts.join('/')}`
      if (request.method === 'GET') {
        const file = files.get(key)!
        return new Response(file.bytes, { headers: { 'Content-Type': file.type } })
      }
      const found = await run(
        user,
        'select 1 from storage.objects where bucket_id = $1 and name = $2',
        [bucket, parts.join('/')],
      )
      return found.length
        ? reply(200, { signedURL: `/object/sign/${key}?token=test` })
        : reply(404, { statusCode: '404', error: 'not_found', message: 'Object not found' })
    }
    if (request.method === 'DELETE') {
      const { prefixes } = await request.json()
      const rows = await run(
        user,
        'delete from storage.objects where bucket_id = $1 and name = any ($2) returning name',
        [action, prefixes],
      )
      rows.forEach((r) => files.delete(`${action}/${r.name}`))
      return reply(200, rows)
    }
    if (request.method === 'POST') {
      const [bucket] = await d.setup<{ file_size_limit: number; allowed_mime_types: string[] }>(
        'select * from storage.buckets where id = $1',
        [action],
      )
      const form = await request.formData()
      const file = [...form.values()].find((value) => value instanceof Blob) as Blob
      if (!bucket!.allowed_mime_types.includes(file.type))
        return reply(415, {
          statusCode: '415',
          error: 'invalid_mime_type',
          message: 'mime type not supported',
        })
      if (file.size > bucket!.file_size_limit)
        return reply(413, { statusCode: '413', error: 'Payload too large', message: 'too large' })
      await run(
        user,
        'insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3)',
        [action, rest.join('/'), { size: file.size }],
      )
      files.set(`${action}/${rest.join('/')}`, { bytes: await file.arrayBuffer(), type: file.type })
      return reply(200, { Id: randomUUID(), Key: path })
    }
    const [bucket, ...parts] = action === 'authenticated' ? rest : [action, ...rest]
    const found = await run(
      user,
      'select 1 from storage.objects where bucket_id = $1 and name = $2',
      [bucket, parts.join('/')],
    )
    const file = files.get(`${bucket}/${parts.join('/')}`)
    if (!found.length || !file)
      return reply(404, { statusCode: '404', error: 'not_found', message: 'Object not found' })
    return new Response(file.bytes, { headers: { 'Content-Type': file.type } })
  }

  const api = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init)
    const { pathname, searchParams } = new URL(request.url)
    const [, service, , ...rest_] = pathname.split('/')
    const path = decodeURIComponent(rest_.join('/'))
    if (service === 'functions') return functions[path]!(request, context)
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
    const user: Caller = token === SECRET ? 'service' : (sessions.get(token ?? '') ?? null)
    try {
      if (service === 'rest') return await rest(request, path, searchParams, user)
      if (service === 'auth') return await auth(request, path, searchParams, user)
      if (service === 'storage') return await storage(request, path, user)
      return reply(404, { message: 'Not found' })
    } catch (error) {
      const { code, message } = error as { code?: string; message: string }
      if (!code) console.error('test api:', message)
      return reply(
        code === '42501' ? 403 : Number(/^PT(\d+)$/.exec(code ?? '')?.[1] ?? (code ? 400 : 500)),
        {
          code: code ?? 'TEST',
          message,
          statusCode: '403',
          error: message,
        },
      )
    }
  }

  const connect = (key: string): SupabaseClient =>
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: api as typeof fetch },
    })
  const context: Context = {
    url,
    db: connect(SECRET),
    provider: () => provider,
    allowedOrigins: [url],
    ownerEmail: '',
    background: (work) => void background.push(work),
    web: websites.web,
  }

  /** A signed-in client, exactly like the one in the browser. */
  async function signIn(user: string, level: Level = 'aal2', minutesAgo = 0) {
    const [row] = await d.setup<{ email: string }>(
      `update auth.users set encrypted_password = ${hash("'test-password'")} where id = $1 returning email`,
      [user],
    )
    const client = connect(PUBLIC)
    // Tests start fully signed in, unless they are about the step in between.
    passwordLevel = level
    passwordAge = minutesAgo * 60_000
    const { error } = await client.auth.signInWithPassword({
      email: row!.email,
      password: 'test-password',
    })
    passwordLevel = 'aal1'
    passwordAge = 0
    if (error) throw error
    return client
  }
  return {
    fetch: api,
    context,
    websites,
    signIn,
    connect,
    files,
    enableGoogle: () => void (googleEnabled = true),
    nameOwner: (email: string) => void (context.ownerEmail = email),
    settle: () => Promise.all(background.splice(0)),
  }
}
