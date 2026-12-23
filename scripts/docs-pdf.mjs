// Combines the Markdown docs into one milestone PDF, using installed Chrome or Edge.
import { readFile } from 'node:fs/promises'
import { marked } from 'marked'
import { chromium } from 'playwright-core'

const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const short = version.replace(/\.\d+$/, '')
const output = `docs/milestones/version-${short}.pdf`
const files = [
  'PROJECT_OVERVIEW',
  'PROJECT_STATUS',
  'RELEASE_REPORT',
  'DEPLOYMENT_GUIDE',
  'ARCHITECTURE',
  'DEVELOPER_HANDBOOK',
  'FRONTEND_GUIDE',
  'BACKEND_GUIDE',
  'DATABASE_GUIDE',
  'AI_ENGINE',
  'RAG_AND_KNOWLEDGE_BASE',
  'DATASET_INGESTION',
  'MULTILINGUAL_SYSTEM',
  'MEMORY_SYSTEM',
  'SECURITY_GUIDE',
  'SECURITY_AUDIT',
  'TESTING_REPORT',
  'LOAD_TESTING_REPORT',
]
const sections = await Promise.all(
  files.map(async (name) => marked.parse(await readFile(`docs/${name}.md`, 'utf8'))),
)
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>ShikkhaSetu ${short}</title><style>
body{font:10.5pt/1.55 'Segoe UI',sans-serif;color:#17293b}
h1,h2,h3{color:#123b63;line-height:1.2;break-after:avoid}
h1{font-size:21pt;margin:0 0 12pt}h2{font-size:14pt;margin:18pt 0 6pt}
section+section{break-before:page}
table{border-collapse:collapse;width:100%;margin:8pt 0}tr{break-inside:avoid}
th,td{border:1px solid #d3e0e8;padding:5pt 7pt;text-align:left;vertical-align:top}th{background:#f2f7fa}
code{font:9pt Consolas,monospace;background:#f2f7fa;padding:1pt 3pt;overflow-wrap:anywhere}
pre{background:#f2f7fa;padding:9pt;break-inside:avoid}pre code{padding:0;white-space:pre-wrap}
a{color:#0f6674}</style>${sections.map((s) => `<section>${s}</section>`).join('')}</html>`

const launch = (channel) => chromium.launch({ channel })
const browser = await launch('chrome').catch(() => launch('msedge'))
try {
  const page = await browser.newPage()
  await page.setContent(html)
  await page.pdf({
    path: output,
    format: 'A4',
    margin: { top: '18mm', bottom: '18mm', left: '17mm', right: '17mm' },
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#465c71">ShikkhaSetu ${short} &nbsp;·&nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
  })
} finally {
  await browser.close()
}
console.log(`Created ${output}`)
