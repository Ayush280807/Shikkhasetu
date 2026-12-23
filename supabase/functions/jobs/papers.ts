/** The two steps between the pages of a paper and its questions. */
import { AppError, estimateTokens, generateJson, inputRoom, must } from '../_shared/control.ts'
import type { Context } from '../_shared/http.ts'
import {
  assemble,
  describeSubject,
  findByRules,
  findTopic,
  type Found,
  type Line,
  type Page,
  paperKinds,
  paperPrompt,
  paperSchema,
  parseFound,
  partEnd,
  readHeader,
  type Subject,
  toLines,
  topicPrompt,
  topicSchema,
} from '../_shared/paper.ts'
import { looksLikeImage, readPicture, toDataUrl } from '../_shared/picture.ts'

export type Job = {
  kind: string
  /** The paper, or the paper and the page as <paper>/<page>. */
  key: string
  user: string | null
  claim: string
  progress: unknown
}
export type Later = { wait: number; progress?: unknown }

/** The paper was deleted while its job was waiting. */
const gone = () => new AppError(404, 'gone', 'This paper no longer exists.')
const purpose = 'paper'

/** Copies the text of one page out of its picture. */
export async function readPage(context: Context, job: Job): Promise<undefined> {
  const { db } = context
  const [paper, page] = job.key.split('/')
  const { data } = await db.storage.from('papers').download(`${paper}/${page}.jpg`)
  if (!data || !job.user) throw gone()
  const bytes = new Uint8Array(await data.arrayBuffer())
  const isPicture = looksLikeImage(bytes, 'image/jpeg')
  const result = isPicture
    ? await readPicture(
        context,
        { user: job.user, key: crypto.randomUUID(), purpose },
        toDataUrl(bytes, 'image/jpeg'),
        `
- This is a page of an examination paper. Keep every number, section heading, mark and option exactly as printed, and start each question and each part on a new line.
- Leave out handwriting, stamps and roll numbers that are not part of the printed paper.`,
      )
    : { text: '', unclear_parts: [] }
  must(
    await db.rpc('save_paper_page', {
      p_paper: paper,
      p_page: Number(page),
      p_content: result.text,
      p_unclear: result.unclear_parts,
    }),
  )
}

type Paper = Subject & {
  edited: boolean
  pages: Page[]
  questions: { id: string; text: string }[]
}
/** How far the AI has come. `size` shows whether the text has changed in the meantime. */
type Progress = { size: number; next: number; room: number; found: Found[] }

const sizeOf = (lines: Line[]) => lines.reduce((sum, line) => sum + line.text.length + 1, 0)
/** Every question takes about 75 tokens of the answer, and an answer has to stay below 3,500. */
const MOST_ROOM = 1300

/** Lets the AI mark the questions of one part of the paper, and saves them after the last part. */
export async function sortPaper(context: Context, job: Job): Promise<Later | undefined> {
  const { db } = context
  const found = must(await db.rpc('paper_to_sort', { p_paper: job.key })) as Paper | null
  if (!found || !job.user) throw gone()
  const paper = found
  if (paper.edited) return addTopics(context, job, paper)

  const lines = toLines(paper.pages)
  const about = describeSubject(paper)
  const limit = await inputRoom(context)
  const fixed = estimateTokens(paperPrompt + about + JSON.stringify(paperSchema)) + 150
  const old = job.progress as Progress | null
  const progress =
    old?.size === sizeOf(lines)
      ? old
      : { size: sizeOf(lines), next: 0, room: Math.min(MOST_ROOM, limit - fixed), found: [] }

  const save = (items: Found[], byAi: boolean) => {
    const { questions, unused } = assemble(lines, items, paper)
    const { full_marks, minutes } = readHeader(lines)
    return db.rpc('save_paper_questions', {
      p_paper: job.key,
      p_questions: questions,
      p_unused: unused.join('\n').slice(0, 8000),
      p_full_marks: full_marks,
      p_minutes: minutes,
      p_by_ai: byAi,
    })
  }

  const { next, room } = progress
  const end = partEnd(lines, next, room)
  const part = lines.slice(next, end)
  const last = progress.found.at(-1)
  try {
    const items = await generateJson(
      context,
      { user: job.user, key: crypto.randomUUID(), purpose, slot: 'default' },
      {
        system: paperPrompt,
        turns: [
          {
            role: 'user',
            content: `${about}
${last ? `The lines before these belong to: ${last.section || 'no section'}. ${last.choice}\n` : ''}Lines:
${part.map((line, i) => `${next + i + 1}| ${line.text}`).join('\n')}`,
          },
        ],
        schema: paperSchema,
      },
      (value: { questions: Found[] }) => parseFound(value, next, end),
    )
    const all = [...progress.found, ...items]
    if (end < lines.length) return { wait: 0, progress: { ...progress, next: end, found: all } }
    must(await save(all, true))
    return undefined
  } catch (error) {
    // The answer did not fit, so the next try sends half. A small part counts as a failed attempt.
    const size = estimateTokens(part.map((line) => line.text).join('\n'))
    if (error instanceof AppError && error.code === 'too_long' && size > 200 && part.length > 4)
      return { wait: 0, progress: { ...progress, room: size / 2 } }
    // Until a model is free, the student can already work with what the labels show.
    must(await save(findByRules(lines), false))
    throw error
  }
}

/** Gives topics to questions that a person has written or corrected, some at a time. */
async function addTopics(context: Context, job: Job, paper: Paper): Promise<Later | undefined> {
  const { db } = context
  const about = describeSubject(paper)
  let room = Math.min(
    MOST_ROOM,
    (await inputRoom(context)) -
      estimateTokens(topicPrompt + about + JSON.stringify(topicSchema)) -
      150,
  )
  const some = paper.questions.filter(({ text }, i) => {
    room -= estimateTokens(text) + 10
    return i < 25 && (i === 0 || room > 0)
  })
  const items = some.length
    ? await generateJson(
        context,
        { user: job.user!, key: crypto.randomUUID(), purpose, slot: 'default' },
        {
          system: topicPrompt,
          turns: [
            {
              role: 'user',
              content: `${about}\nQuestions:\n${some.map((q, i) => `${i + 1}. ${q.text}`).join('\n')}`,
            },
          ],
          schema: topicSchema,
        },
        (value: {
          questions: (Pick<Found, 'kind' | 'topic' | 'unit' | 'difficulty'> & { n: number })[]
        }) =>
          some.map(({ id }, i) => {
            const item = value.questions.find((q) => q.n === i + 1)
            const known = item && paperKinds.includes(item.kind)
            return {
              id,
              kind: known ? item.kind : 'theory',
              ...findTopic(paper, item?.topic.trim() || 'Other', item?.unit ?? 0),
              difficulty: Math.min(3, Math.max(1, Math.round(item?.difficulty ?? 2))),
            }
          }),
      )
    : []
  must(await db.rpc('save_question_topics', { p_paper: job.key, p_items: items }))
  return some.length < paper.questions.length ? { wait: 0 } : undefined
}
