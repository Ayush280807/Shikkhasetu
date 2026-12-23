import { AppError, must } from '../_shared/control.ts'
import {
  type Caller,
  type Context,
  endpoint,
  invalid,
  readId,
  requireRecentSignIn,
  requireRole,
} from '../_shared/http.ts'

type Input = Caller & { body: Record<string, unknown> }

const PAGE = 100
/** A person can have 60 pictures, so this only stops a loop that would never end. */
const MOST = 100 * PAGE

/** Every file in a person's folder. Older files may be one folder deeper. */
async function listFiles(db: Context['db'], folder: string, depth = 0): Promise<string[]> {
  const files = db.storage.from('uploads')
  const found: string[] = []
  for (let offset = 0; offset < MOST; offset += PAGE) {
    const page = must(await files.list(folder, { limit: PAGE, offset })) ?? []
    for (const item of page) {
      const path = `${folder}/${item.name}`
      // Folders have no id. They exist only as part of the names of the files inside.
      if (item.id === null && depth < 5) found.push(...(await listFiles(db, path, depth + 1)))
      else found.push(path)
    }
    if (page.length < PAGE) break
  }
  return found
}

/** Removes the account, its files and, through the database's own rules, all its records. */
async function deleteAccount({ db }: Context, user: string) {
  // Files first. If this fails the account still exists, so the action can simply be repeated.
  const paths = await listFiles(db, user)
  for (let i = 0; i < paths.length; i += PAGE)
    must(await db.storage.from('uploads').remove(paths.slice(i, i + PAGE)))
  const { error } = await db.auth.admin.deleteUser(user)
  if (error) {
    console.error('delete user', error.message)
    throw new AppError(500, 'server', 'The account could not be deleted. Please try again.')
  }
}

async function deleteOwn(input: Input) {
  const { user, body, context } = input
  if (body.confirm !== 'DELETE') throw invalid('Type DELETE to confirm.')
  requireRecentSignIn(input, 0.5)
  if (!must(await context.db.rpc('can_delete_account', { p_user: user }))) {
    throw new AppError(
      409,
      'last_admin',
      'You are the only administrator. Give another person the role first.',
    )
  }
  await deleteAccount(context, user)
  return { deleted: true }
}

/** What an administrator can do for another account. Every action is written to the log. */
async function administer(input: Input) {
  await requireRole(input, 'admin')
  requireRecentSignIn(input, 12)
  const { user, body, context } = input
  const { db } = context
  const target = readId(body.user_id, 'Account')
  if (target === user) throw invalid('Use Settings and privacy to change your own account.')
  const found = await db.auth.admin.getUserById(target)
  if (found.error || !found.data.user)
    throw new AppError(404, 'not_found', 'This account no longer exists.')
  const log = async (action: string, details: object = {}) =>
    must(
      await db.rpc('log_admin_action', {
        p_actor: user,
        p_action: action,
        p_user: target,
        p_details: details,
      }),
    )
  const failed = (error: { message: string } | null) => {
    if (!error) return
    console.error('admin', body.action, error.message)
    throw new AppError(500, 'server', 'This did not work. Please try again.')
  }

  switch (body.action) {
    case 'delete_user': {
      // Typing the address again makes it hard to delete the wrong person.
      const typed = typeof body.confirm === 'string' ? body.confirm.trim().toLowerCase() : ''
      if (typed !== found.data.user.email?.toLowerCase())
        throw invalid('Type the email address of this account to confirm.')
      const roles = must(await db.from('user_roles').select('role').eq('user_id', target))
      if (roles.some((row) => row.role === 'admin'))
        throw new AppError(
          409,
          'is_admin',
          'Remove the administrator role from this account first.',
        )
      await deleteAccount(context, target)
      await log('user.delete')
      return { done: true }
    }
    case 'confirm_email':
      failed((await db.auth.admin.updateUserById(target, { email_confirm: true })).error)
      await log('user.confirm_email')
      return { done: true }
    case 'remove_two_step': {
      const list = await db.auth.admin.mfa.listFactors({ userId: target })
      failed(list.error)
      for (const factor of list.data?.factors ?? [])
        failed((await db.auth.admin.mfa.deleteFactor({ id: factor.id, userId: target })).error)
      await log('user.remove_two_step')
      return { done: true }
    }
    default:
      throw invalid('Unknown action.')
  }
}

export const handler = endpoint((input) =>
  input.body.action === undefined ? deleteOwn(input) : administer(input),
)
