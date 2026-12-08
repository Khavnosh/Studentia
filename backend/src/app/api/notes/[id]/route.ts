import { getNote, updateNote, deleteNote } from '@/lib/db'
import { getTokenFromRequest } from '@/lib/auth'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import { indexNoteEmbedding } from '@/lib/rag'
import { instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

type Params = { params: Promise<{ id: string }> }

export const GET = instrument('/api/notes/:id', 'GET', async (req: Request, ctx) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await (ctx as Params).params
  const note = await getNote(id, payload.sub)
  if (!note) return corsError('Note not found', 404)
  return corsJson(note)
})

export const PUT = instrument('/api/notes/:id', 'PUT', async (req: Request, ctx) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await (ctx as Params).params
  const body = await req.json().catch(() => null)
  if (!body || typeof body.title !== 'string' || typeof body.content !== 'string') {
    return corsError('title and content are required', 400)
  }

  const note = await updateNote(id, payload.sub, { title: body.title, content: body.content })
  if (!note) return corsError('Note not found', 404)
  await indexNoteEmbedding(note)
  return corsJson(note)
})

export const DELETE = instrument('/api/notes/:id', 'DELETE', async (req: Request, ctx) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await (ctx as Params).params
  const ok = await deleteNote(id, payload.sub)
  if (!ok) return corsError('Note not found', 404)
  return corsJson({ ok: true })
})
