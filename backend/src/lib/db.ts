import type { Note, User } from './types'

/**
 * In-memory store — swap for Supabase PostgreSQL (pgvector) later.
 * All access goes through these functions so the change is isolated.
 */

const users = new Map<string, User>()
const usersByUsername = new Map<string, string>()
const usersByEmail = new Map<string, string>()
const notes = new Map<string, Note>()

// ── Users ──────────────────────────────────────────────────────────

export function findUserByUsername(username: string): User | undefined {
  const id = usersByUsername.get(username.toLowerCase())
  return id ? users.get(id) : undefined
}

export function findUserByEmail(email: string): User | undefined {
  const id = usersByEmail.get(email.toLowerCase())
  return id ? users.get(id) : undefined
}

export function findUserById(id: string): User | undefined {
  return users.get(id)
}

export function createUser(user: User): User {
  users.set(user.id, user)
  usersByUsername.set(user.username.toLowerCase(), user.id)
  usersByEmail.set(user.email.toLowerCase(), user.id)
  return user
}

// ── Notes ──────────────────────────────────────────────────────────

export function listNotesByUser(userId: string): Note[] {
  return [...notes.values()]
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getNote(id: string, userId: string): Note | undefined {
  const note = notes.get(id)
  return note && note.userId === userId ? note : undefined
}

export function createNote(note: Note): Note {
  notes.set(note.id, note)
  return note
}

export function updateNote(id: string, userId: string, data: Pick<Note, 'title' | 'content'>): Note | undefined {
  const note = getNote(id, userId)
  if (!note) return undefined
  const updated: Note = {
    ...note,
    ...data,
    updatedAt: new Date().toISOString(),
  }
  notes.set(id, updated)
  return updated
}

export function deleteNote(id: string, userId: string): boolean {
  const note = getNote(id, userId)
  if (!note) return false
  notes.delete(id)
  return true
}
