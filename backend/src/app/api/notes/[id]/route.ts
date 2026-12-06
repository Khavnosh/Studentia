import { getNote, updateNote, deleteNote } from '@/lib/db'
import { getTokenFromRequest } from '@/lib/auth'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

type Params = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Params) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await params
  const note = getNote(id, payload.sub)
  if (!note) return corsError('Note not found', 404)
  return corsJson(note)
}

export async function PUT(req: Request, { params }: Params) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await params
  const body = await req.json().catch(() => null)
  if (!body || typeof body.title !== 'string' || typeof body.content !== 'string') {
    return corsError('title and content are required', 400)
  }

  const note = updateNote(id, payload.sub, { title: body.title, content: body.content })
  if (!note) return corsError('Note not found', 404)
  return corsJson(note)
}

export async function DELETE(req: Request, { params }: Params) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const { id } = await params
  const ok = deleteNote(id, payload.sub)
  if (!ok) return corsError('Note not found', 404)
  return corsJson({ ok: true })
}
