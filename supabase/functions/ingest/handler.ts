import { embed, must } from '../_shared/control.ts'
import { chunkPages, type Page } from '../_shared/chunk.ts'
import { endpoint, readOptionalId, requireRole } from '../_shared/http.ts'

// Small, because the free search model runs on the same server with little computing time.
const BATCH = 10

/**
 * Processes one small batch and returns. The admin page calls it again until the work is
 * done, so a large document never runs into the time limit of a single call.
 */
export const handler = endpoint(async (input) => {
  await requireRole(input, 'admin')
  const { user, body, context } = input
  const { db } = context
  const job = must(
    await db.rpc('claim_ingestion', { p_resource: readOptionalId(body.resource_id, 'Document') }),
  ) as { resource_id: string; step: 'chunk' | 'embed' } | null
  if (!job) return { worked: false }

  const id = job.resource_id
  try {
    if (job.step === 'chunk') {
      const pages = must(
        await db
          .from('document_pages')
          .select('page, content')
          .eq('resource_id', id)
          .order('page')
          .limit(2000),
      ) as Page[]
      const chunks = chunkPages(pages)
      if (!chunks.length) throw new Error('No readable text was found.')
      must(await db.rpc('save_chunks', { p_resource: id, p_chunks: chunks }))
    } else {
      const chunks = must(
        await db
          .from('document_chunks')
          .select('id, content')
          .eq('resource_id', id)
          .is('embedding', null)
          .order('position')
          .limit(BATCH),
      )
      const { vectors } = chunks.length
        ? await embed(
            context,
            { user, key: crypto.randomUUID(), purpose: 'ingest' },
            chunks.map((c) => c.content),
          )
        : { vectors: [] }
      must(
        await db.rpc('save_embeddings', {
          p_resource: id,
          p_items: chunks.map((c, i) => ({ ...c, embedding: JSON.stringify(vectors[i]) })),
        }),
      )
    }
    return { worked: true, resource_id: id }
  } catch (error) {
    const message = (error as Error).message
    await db.rpc('fail_ingestion', { p_resource: id, p_error: message })
    return { worked: true, resource_id: id, error: message }
  }
})
