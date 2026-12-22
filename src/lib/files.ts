import type { PDFDocumentProxy } from 'pdfjs-dist'
import { UserError } from './data'

const MAX_SIDE = 1800

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new UserError('This picture could not be prepared.')),
      'image/jpeg',
      0.85,
    ),
  )

/**
 * Makes a photo small enough to send. Redrawing it also removes hidden details that phones
 * add, such as the place where the photo was taken.
 */
export async function shrinkImage(file: Blob): Promise<Blob> {
  let picture: ImageBitmap
  try {
    picture = await createImageBitmap(file)
  } catch {
    throw new UserError(
      'This file could not be opened as a picture. Use a JPEG, PNG or WebP image.',
    )
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const context = canvas.getContext('2d')!
  // Transparent pictures would otherwise turn black as a JPEG.
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return toJpeg(canvas)
}

/** Opens a PDF inside the browser. The PDF reader is downloaded only when it is needed. */
export async function openPdf(file: Blob): Promise<PDFDocumentProxy> {
  const pdf = await import('pdfjs-dist')
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).href
  try {
    return await pdf.getDocument({ data: await file.arrayBuffer() }).promise
  } catch (error) {
    throw new UserError(
      (error as Error).name === 'PasswordException'
        ? 'This PDF is locked with a password. Remove the password first.'
        : 'This file could not be opened as a PDF.',
    )
  }
}

/** The text stored in one page. Scanned pages have none. */
export async function pageText(pdf: PDFDocumentProxy, number: number) {
  const page = await pdf.getPage(number)
  const { items } = await page.getTextContent()
  return items
    .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
    .join('')
    .trim()
}

/** Draws one page as a picture, so that a scanned page can be read by the AI. */
export async function pageImage(pdf: PDFDocumentProxy, number: number) {
  const page = await pdf.getPage(number)
  const natural = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({
    scale: Math.min(2, MAX_SIDE / Math.max(natural.width, natural.height)),
  })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvas, viewport }).promise
  return toJpeg(canvas)
}

export const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new UserError('This file could not be read.'))
    reader.readAsDataURL(blob)
  })

export async function sha256(file: Blob) {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function saveFile(name: string, content: string, type = 'application/json') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
