// Makes a backend function that answers like an AI company, with fixed text, so that a load test
// costs nothing. It is only for a STAGING project. The folder it writes is not in the repository,
// and the function answers nothing at all where FAKE_AI is not set to "staging".
//
// Usage: node scripts/fake-ai.mjs          writes supabase/functions/fake-ai
//        node scripts/fake-ai.mjs remove   deletes it again
// docs/LOAD_TESTING.md says how to use it.
import { mkdirSync, rmSync } from 'node:fs'
import { build } from 'vite'

const folder = 'supabase/functions/fake-ai'
rmSync(folder, { recursive: true, force: true })
if (process.argv[2] === 'remove') console.log(`Deleted ${folder}`)
else {
  mkdirSync(folder, { recursive: true })
  await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    ssr: { noExternal: true },
    build: {
      ssr: 'tests/load/fakeAi.function.ts',
      outDir: folder,
      minify: false,
      rollupOptions: { output: { entryFileNames: 'index.ts' } },
    },
  })
  console.log(`Wrote ${folder}/index.ts. Deploy it to a staging project only.`)
}
