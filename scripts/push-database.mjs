// Brings new migrations to the live database. Direct connections to it are closed for every address
// in the world. This opens them for this computer only, and closes them again at the end, also when
// something fails. The website does not use such connections, so it does not notice.
//
// Usage: npm run push:database             shows what would happen
//        npm run push:database -- --yes    does it
import { execFileSync } from 'node:child_process'

/** Addresses that nobody can connect from, one for each kind. */
const NOBODY = ['127.0.0.1/32', '::1/128']
const supabase = (...words) =>
  execFileSync(process.env.SUPABASE_CLI ?? 'npx supabase', words, {
    encoding: 'utf8',
    shell: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
const allow = (addresses) =>
  supabase(
    ...['network-restrictions', 'update', '--experimental', '--yes'],
    ...addresses.flatMap((address) => ['--db-allow-cidr', address]),
  )

if (!process.argv.includes('--yes')) {
  console.log(supabase('migration', 'list', '--remote'))
  console.log('Make a backup first (npm run backup). Then run this again with --yes.')
} else {
  const response = await fetch('https://api.ipify.org')
  const address = (await response.text()).trim()
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(address))
    throw new Error('The address of this computer could not be found.')
  try {
    allow([`${address}/32`, '::1/128'])
    // The change needs some seconds to reach every server.
    await new Promise((done) => setTimeout(done, 15_000))
    console.log(supabase('db', 'push', '--remote', '--yes'))
  } finally {
    allow(NOBODY)
    console.log('Direct connections to the database are closed again.')
  }
}
