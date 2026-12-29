// Looks for keys, tokens and passwords in the files of this project and in the built website.
// With --history it also reads every change that was ever committed.
//
// Usage: node scripts/check-secrets.mjs [--history]
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/** The shapes of real secrets. Names of settings and publishable keys are not secret. */
const shapes = {
  'secret key of Supabase': /\bsb_secret_[\w-]{16,}/,
  'access token of Supabase': /\bsbp_[a-f0-9]{30,}/,
  'signed token': /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{15,}/,
  'key of Groq': /\bgsk_[A-Za-z0-9]{20,}/,
  'key of OpenAI or a similar service': /\bsk-(?:proj-|svcacct-|or-|ant-)?[\w-]{24,}/,
  'client secret of Google': /\bGOCSPX-[\w-]{20,}/,
  'key of Google': /\bAIza[\w-]{35}\b/,
  'token of GitHub': /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,})/,
  'token of Vercel': /\bvc[pkrai]_[A-Za-z0-9]{20,}/,
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  'address with a password':
    /\b(?:postgres(?:ql)?|mysql|redis|https?):\/\/[^\s:/@"'`]+:[^\s:/@"'`$<{]{6,}@[\w.-]*/,
  'app password of Google':
    /\bSMTP_PASS(?:WORD)?\s*[=:]\s*["']?[a-z]{4} ?[a-z]{4} ?[a-z]{4} ?[a-z]{4}\b/,
}
/** Invented for the test that such addresses are refused. */
const invented = ['https://admin:secret@www.uni.ac.in']
const found = []
function look(text, place) {
  for (const [name, shape] of Object.entries(shapes)) {
    // Only the beginning is printed, so that the report itself gives nothing away.
    const hit = shape.exec(text)
    if (hit && !invented.includes(hit[0])) found.push(`${place}: ${name}, "${hit[0].slice(0, 8)}…"`)
  }
}

const inside = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? inside(join(folder, entry.name)) : [join(folder, entry.name)],
  )
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 })
const files = [
  // Also new files that are not committed yet, but never the ones that Git ignores.
  ...git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(Boolean),
  ...(existsSync('dist') ? inside('dist') : []),
]
let read = 0
for (const file of new Set(files)) {
  let text
  try {
    text = readFileSync(file, 'latin1')
  } catch (error) {
    // Git still lists a file that was deleted and not committed yet.
    if (error.code === 'ENOENT') continue
    throw error
  }
  if (text.length > 2e7) continue
  look(text, file)
  read++
}
const forbidden = files.filter((file) =>
  /(^|[\\/])(\.env(\..+)?|kaggle\.json|.+\.(pem|p12|key))$/.test(file),
)
for (const file of forbidden)
  if (!file.endsWith('.env.example')) found.push(`${file}: does not belong here`)

let changes = 0
if (process.argv.includes('--history')) {
  const log = spawn('git', ['log', '--all', '-p', '--no-color', '--format=commit %h'])
  let commit = ''
  for await (const line of createInterface({ input: log.stdout, crlfDelay: Infinity })) {
    if (line.startsWith('commit ')) commit = line
    else if (line[0] === '+') {
      changes++
      look(line, commit)
    }
  }
}
if (found.length) {
  console.error(`FOUND ${found.length}\n- ${[...new Set(found)].join('\n- ')}`)
  process.exit(1)
}
console.log(
  `PASSED: no secrets in ${read} files${changes ? ` and ${changes} lines of the history` : ''}`,
)
