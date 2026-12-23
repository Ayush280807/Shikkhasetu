import { load, UserError } from '@/lib/data'
import { openPdf, pageImage, pageText, shrinkImage } from '@/lib/files'
import { db } from '@/lib/supabase'

export const MOST_PAGES = 16
export const MAX_BYTES = 40 * 1024 * 1024
export const accepted = 'image/jpeg,image/png,image/webp,application/pdf'

type Pdf = Awaited<ReturnType<typeof openPdf>>
/** A file that the student chose, or a part of it: one PDF can hold the papers of many years. */
export type Chosen = {
  key: string
  file: File
  pdf: Pdf | null
  pages: number
  from: number
  to: number
  year: string
  session: string
}

/** File names often contain the year, such as "DSA 2023.pdf" or "CS301_2022-23.pdf". */
export function yearIn(name: string, newest = new Date().getFullYear()) {
  const found = /(?<!\d)((?:19|20)\d{2})(?!\d)/.exec(name)?.[1]
  return found && Number(found) <= newest ? found : ''
}

export async function openFile(file: File): Promise<Chosen> {
  if (file.size > MAX_BYTES)
    throw new UserError(`${file.name} is larger than 40 MB. Choose a smaller file.`)
  if (!accepted.includes(file.type) || !file.type)
    throw new UserError(`${file.name} cannot be used. Choose a PDF or a JPEG, PNG or WebP picture.`)
  const pdf = file.type === 'application/pdf' ? await openPdf(file) : null
  const pages = pdf?.numPages ?? 1
  return {
    key: crypto.randomUUID(),
    file,
    pdf,
    pages,
    from: 1,
    to: Math.min(pages, MOST_PAGES),
    year: yearIn(file.name),
    session: '',
  }
}

type Page = { content: string; picture: Blob }
/** A PDF from a computer holds its text. A scan or a font without letters has to be read. */
const isReadable = (text: string) => {
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  const strange = text.match(/[\p{Co}\p{Cn}�]/gu)?.length ?? 0
  return letters >= 60 && strange * 20 < letters && letters * 2.5 > text.replace(/\s/g, '').length
}
async function pagesOf(chosen: Chosen, onPage: () => void) {
  const pages: Page[] = []
  if (!chosen.pdf) {
    pages.push({ content: '', picture: await shrinkImage(chosen.file) })
    onPage()
    return pages
  }
  for (let n = chosen.from; n <= chosen.to; n++) {
    const text = await pageText(chosen.pdf, n)
    pages.push({
      content: isReadable(text) ? text.slice(0, 20000) : '',
      picture: await pageImage(chosen.pdf, n),
    })
    onPage()
  }
  return pages
}

export type Details = {
  university_id: string
  institution_id: string | null
  programme_id: string | null
  course: string
  term: number
  subject_id: string | null
  subject_name: string
  subject_code: string
  exam_year: number
  exam_session: string
  full_marks?: number | null
  minutes?: number | null
  source_url?: string | null
}

/** Uploads one paper made of these files. Returns its id. */
export async function addPaper(
  details: Details,
  files: Chosen[],
  onProgress: (text: string) => void,
) {
  const total = files.reduce((sum, file) => sum + file.to - file.from + 1, 0)
  if (total > MOST_PAGES)
    throw new UserError(
      `This paper would have ${total} pages. One paper can have up to ${MOST_PAGES}.`,
    )
  const pages: Page[] = []
  let done = 0
  for (const file of files)
    pages.push(...(await pagesOf(file, () => onProgress(`Preparing page ${++done} of ${total}`))))

  const id = await load<string>(
    db().rpc('create_paper', {
      p_details: details,
      p_pages: pages.map(({ content }) => ({ content, has_picture: true })),
    }),
  )
  for (const [i, { picture }] of pages.entries()) {
    onProgress(`Uploading page ${i + 1} of ${total}`)
    const send = () =>
      db()
        .storage.from('papers')
        .upload(`${id}/${i + 1}.jpg`, picture, { contentType: 'image/jpeg' })
    // Phones lose their connection for a moment more often than for good.
    const stored = (await send()).error && (await send())
    if (stored && stored.error)
      throw new UserError(
        'A page could not be uploaded. Check your connection and add this paper again.',
      )
  }
  await load(db().rpc('start_paper', { p_paper: id }))
  return id
}
