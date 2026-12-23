/**
 * Builds the website: the files for the browser, and a finished HTML page for every public address.
 * Usage: node scripts/build.mjs [folder, usually dist] [how many papers to finish, usually all]
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

const [, , folder = 'dist', papers = Infinity] = process.argv
const site = resolve(folder)
const tools = resolve('node_modules/.cache/prerender')
const quiet = { logLevel: 'warn' }
const rolldownOptions = { checks: { pluginTimings: false } }

await Promise.all([
  build({ ...quiet, build: { outDir: site, emptyOutDir: true, rolldownOptions } }),
  build({
    ...quiet,
    build: {
      rolldownOptions,
      ssr: 'src/prerender.tsx',
      outDir: tools,
      emptyOutDir: true,
      copyPublicDir: false,
    },
  }),
])

const assets = await readdir(join(site, 'assets'))
function find(start, end) {
  const file = assets.find((name) => name.startsWith(start) && name.endsWith(end))
  if (!file) throw new Error(`${start}${end} is missing from the build`)
  return `/assets/${file}`
}
// The two typefaces of every page. Without this the browser finds them only after the styles.
const fonts = ['inter-latin-wght', 'plus-jakarta-sans-latin-wght'].map(
  (name) =>
    `<link rel="preload" as="font" type="font/woff2" crossorigin href="${find(name, '.woff2')}" />`,
)
const page = await readFile(join(site, 'index.html'), 'utf8')
const { renderSite } = await import(pathToFileURL(join(tools, 'prerender.js')).href)
const files = await renderSite(
  page.replace('</title>', () => `</title>\n    ${fonts.join('\n    ')}`),
  find('Markdown-', '.css'),
  Number(papers),
)
const waiting = [...files]
async function save() {
  for (let file = waiting.pop(); file; file = waiting.pop()) {
    const [name, text] = file
    await mkdir(dirname(join(site, name)), { recursive: true })
    await writeFile(join(site, name), text)
  }
}
await Promise.all(Array.from({ length: 16 }, save))
const pages = [...files.keys()].filter((name) => name.endsWith('.html')).length
console.log(`Built ${pages} pages in ${site}`)
// The database client keeps timers that would hold this process open.
process.exit()
