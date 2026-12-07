import { api, apiForm } from './api'
import { htmlToMarkdown } from '../lib/richText'
import type { ImportFileResult, Note } from '../types'

export async function listNotes(): Promise<Note[]> {
  return api<Note[]>('/notes')
}

export async function getNote(id: string): Promise<Note | null> {
  try {
    return await api<Note>(`/notes/${id}`)
  } catch {
    return null
  }
}

export async function createNote(data: Pick<Note, 'title' | 'content'>): Promise<Note> {
  return api<Note>('/notes', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateNote(
  id: string,
  data: Pick<Note, 'title' | 'content'>,
): Promise<Note> {
  return api<Note>(`/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export async function deleteNote(id: string): Promise<void> {
  await api<{ ok: boolean }>(`/notes/${id}`, { method: 'DELETE' })
}

/** Accepts .docx, .txt, .md; the server extracts title + content. */
export async function importFile(file: File): Promise<ImportFileResult> {
  const formData = new FormData()
  formData.append('file', file)
  return apiForm<ImportFileResult>('/notes/import', formData)
}

export function exportNoteAsMarkdown(note: Note): void {
  const body = htmlToMarkdown(note.content)
  const blob = new Blob([`# ${note.title}\n\n${body}`], {
    type: 'text/markdown',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${note.title || 'note'}.md`
  a.click()
  URL.revokeObjectURL(url)
}
