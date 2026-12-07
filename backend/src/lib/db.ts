import type { Note, User } from './types'
import {
  isSupabaseConfigured,
  supabaseDelete,
  supabaseGet,
  supabasePatch,
  supabasePost,
  supabaseRpc,
} from './supabase'
import { cosineSimilarity } from './gemini'

/**
 * Data access layer.
 *
 * Supabase PostgreSQL (+ pgvector) when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are set; otherwise an in-memory store so the
 * app runs standalone. All access goes through these async functions so
 * callers never care which backend is active.
 *
 * Schema: backend/supabase/schema.sql
 */

// ── In-memory fallback ────────────────────────────────────────────

const memUsers = new Map<string, User>()
const memUsersByUsername = new Map<string, string>()
const memUsersByEmail = new Map<string, string>()
const memNotes = new Map<string, Note>()
/** Simulated embeddings (when Gemini is off) keyed by note id. */
const memEmbeddings = new Map<string, { userId: string; vector: number[] }>()

function usingSupabase(): boolean {
  return isSupabaseConfigured()
}

// ── Row mapping ───────────────────────────────────────────────────

interface UserRow {
  id: string
  username: string
  email: string
  password_hash: string
  created_at: string
}

interface NoteRow {
  id: string
  user_id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  }
}

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function userToRow(user: User) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    password_hash: user.passwordHash,
    created_at: user.createdAt,
  }
}

function noteToRow(note: Note) {
  return {
    id: note.id,
    user_id: note.userId,
    title: note.title,
    content: note.content,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  }
}

function encodeVector(vector: number[]): string {
  return `[${vector.join(',')}]`
}

// ── Users ─────────────────────────────────────────────────────────

export async function findUserByUsername(username: string): Promise<User | undefined> {
  if (!usingSupabase()) {
    const id = memUsersByUsername.get(username.toLowerCase())
    return id ? memUsers.get(id) : undefined
  }
  const rows = await supabaseGet<UserRow[]>(
    '/users',
    `?username=eq.${encodeURIComponent(username)}&limit=1`,
  )
  return rows[0] ? rowToUser(rows[0]) : undefined
}

export async function findUserByEmail(email: string): Promise<User | undefined> {
  if (!usingSupabase()) {
    const id = memUsersByEmail.get(email.toLowerCase())
    return id ? memUsers.get(id) : undefined
  }
  const rows = await supabaseGet<UserRow[]>(
    '/users',
    `?email=eq.${encodeURIComponent(email)}&limit=1`,
  )
  return rows[0] ? rowToUser(rows[0]) : undefined
}

export async function findUserById(id: string): Promise<User | undefined> {
  if (!usingSupabase()) return memUsers.get(id)
  const rows = await supabaseGet<UserRow[]>('/users', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  return rows[0] ? rowToUser(rows[0]) : undefined
}

export async function createUser(user: User): Promise<User> {
  if (!usingSupabase()) {
    memUsers.set(user.id, user)
    memUsersByUsername.set(user.username.toLowerCase(), user.id)
    memUsersByEmail.set(user.email.toLowerCase(), user.id)
    return user
  }
  const rows = await supabasePost<UserRow[]>('/users', userToRow(user), {
    prefer: 'return=representation',
  })
  return rows[0] ? rowToUser(rows[0]) : user
}

// ── Notes ─────────────────────────────────────────────────────────

export async function listNotesByUser(userId: string): Promise<Note[]> {
  if (!usingSupabase()) {
    return [...memNotes.values()]
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }
  const rows = await supabaseGet<NoteRow[]>(
    '/notes',
    `?user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
  )
  return rows.map(rowToNote)
}

export async function getNote(id: string, userId: string): Promise<Note | undefined> {
  if (!usingSupabase()) {
    const note = memNotes.get(id)
    return note && note.userId === userId ? note : undefined
  }
  const rows = await supabaseGet<NoteRow[]>(
    '/notes',
    `?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
  )
  return rows[0] ? rowToNote(rows[0]) : undefined
}

export async function createNote(note: Note): Promise<Note> {
  if (!usingSupabase()) {
    memNotes.set(note.id, note)
    return note
  }
  const rows = await supabasePost<NoteRow[]>('/notes', noteToRow(note), {
    prefer: 'return=representation',
  })
  return rows[0] ? rowToNote(rows[0]) : note
}

export async function updateNote(
  id: string,
  userId: string,
  data: Pick<Note, 'title' | 'content'>,
): Promise<Note | undefined> {
  const now = new Date().toISOString()

  if (!usingSupabase()) {
    const note = memNotes.get(id)
    if (!note || note.userId !== userId) return undefined
    const updated: Note = { ...note, ...data, updatedAt: now }
    memNotes.set(id, updated)
    return updated
  }

  const rows = await supabasePatch<NoteRow[]>(
    '/notes',
    { ...data, updated_at: now },
    `?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
    { prefer: 'return=representation' },
  )
  return rows[0] ? rowToNote(rows[0]) : undefined
}

export async function deleteNote(id: string, userId: string): Promise<boolean> {
  if (!usingSupabase()) {
    const note = memNotes.get(id)
    if (!note || note.userId !== userId) return false
    memNotes.delete(id)
    memEmbeddings.delete(id)
    return true
  }

  // Ownership check first so we can report 404 vs forbidden consistently.
  const existing = await getNote(id, userId)
  if (!existing) return false
  await supabaseDelete('/notes', `?id=eq.${encodeURIComponent(id)}`)
  return true
}

// ── Note embeddings (RAG) ─────────────────────────────────────────

/**
 * Store a note embedding. Real Gemini vectors go to pgvector when Supabase
 * is on; simulated vectors stay in memory (dimension mismatch with vector(768)).
 */
export async function saveNoteEmbedding(
  noteId: string,
  userId: string,
  embedding: number[],
  options: { real?: boolean } = {},
): Promise<void> {
  const real = options.real ?? embedding.length === 768

  if (!usingSupabase() || !real) {
    memEmbeddings.set(noteId, { userId, vector: embedding })
    return
  }

  await supabasePost(
    '/note_embeddings',
    {
      note_id: noteId,
      user_id: userId,
      embedding: encodeVector(embedding),
      updated_at: new Date().toISOString(),
    },
    { prefer: 'resolution=merge-duplicates,return=minimal' },
  )
}

/**
 * Rank the user's notes by embedding similarity.
 * Uses the `match_notes` pgvector RPC when possible; otherwise local cosine.
 */
export async function matchNotesByEmbedding(
  userId: string,
  embedding: number[],
  limit = 3,
): Promise<{ note: Note; score: number }[]> {
  const real = embedding.length === 768

  if (usingSupabase() && real) {
    const matches = await supabaseRpc<{ note_id: string; similarity: number }[]>('match_notes', {
      p_user_id: userId,
      query_embedding: encodeVector(embedding),
      match_count: limit,
      match_threshold: 0.0,
    })

    const results: { note: Note; score: number }[] = []
    for (const match of matches ?? []) {
      const note = await getNote(match.note_id, userId)
      if (note) results.push({ note, score: match.similarity })
    }
    return results
  }

  // In-memory (or simulated-vector) path: cosine over stored vectors,
  // falling back to a title+content pseudo-embed if a note has none.
  const notes = await listNotesByUser(userId)
  const scored = notes.map((note) => {
    const stored = memEmbeddings.get(note.id)
    const vector = stored?.vector ?? simulatedEmbed(`${note.title}\n${note.content}`)
    return { note, score: cosineSimilarity(embedding, vector) }
  })
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

/** Drop a stored embedding (called on note delete in memory mode). */
export function clearNoteEmbedding(noteId: string): void {
  memEmbeddings.delete(noteId)
}

/** Deterministic pseudo-embedding for the no-Gemini fallback path. */
export function simulatedEmbed(text: string, dims = 32): number[] {
  const vec = new Array<number>(dims).fill(0)
  for (let i = 0; i < text.length; i++) {
    vec[i % dims] += text.charCodeAt(i) / 255
  }
  const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1
  return vec.map((v) => v / mag)
}
