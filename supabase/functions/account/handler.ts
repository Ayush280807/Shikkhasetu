import { AppError, must } from '../_shared/control.ts'
import { endpoint, invalid } from '../_shared/http.ts'

/** Permanently deletes the signed-in user's own account, files and learning records. */
export const handler = endpoint(async ({ user, body, context }) => {
  if (body.confirm !== 'DELETE') throw invalid('Type DELETE to confirm.')
  const { db } = context
  if (!must(await db.rpc('can_delete_account', { p_user: user }))) {
    throw new AppError(
      409,
      'last_admin',
      'You are the only administrator. Give another person the role first.',
    )
  }

  // Files first. If this fails the account still exists, so the person can simply try again.
  const files = db.storage.from('uploads')
  while (true) {
    const found = must(await files.list(user, { limit: 100 }))
    if (!found?.length) break
    must(await files.remove(found.map((file) => `${user}/${file.name}`)))
  }
  const { error } = await db.auth.admin.deleteUser(user)
  if (error) {
    console.error('delete user', error.message)
    throw new AppError(500, 'server', 'Your account could not be deleted. Please try again.')
  }
  return { deleted: true }
})
