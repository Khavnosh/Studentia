import { listNotesByUser, createNote } from '@/lib/db'
import { getTokenFromRequest } from '@/lib/auth'
import type { Note } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

export async function GET(req: Request) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)
  return corsJson(listNotesByUser(payload.sub))
}

export async function POST(req: Request) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const body = await req.json().catch(() => null)
  if (!body || typeof body.title !== 'string' || typeof body.content !== 'string') {
    return corsError('title and content are required', 400)
  }

  const note: Note = {
    id: crypto.randomUUID(),
    userId: payload.sub,
    title: body.title,
    content: body.content,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  createNote(note)
  return corsJson(note, 201)
}
