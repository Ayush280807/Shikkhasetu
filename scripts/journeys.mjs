// Builds a test copy of the website and runs tests/journeys against it.
// The copy goes to a cache folder, never to dist/, so test settings cannot be deployed.
import { spawnSync } from 'node:child_process'

const env = {
  ...process.env,
  VITE_SUPABASE_URL: 'http://127.0.0.1:4599',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'test-public-key',
}
const run = (args) => {
  const { status } = spawnSync(process.execPath, args, { env, stdio: 'inherit' })
  if (status) process.exit(status)
}
const outDir = 'node_modules/.cache/journey-site'
run([
  'node_modules/vite/bin/vite.js',
  'build',
  '--outDir',
  outDir,
  '--emptyOutDir',
  '--logLevel',
  'error',
])
run(['--no-warnings', 'tests/journeys/run.ts', ...process.argv.slice(2)])
