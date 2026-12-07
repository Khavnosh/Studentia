import type { Note } from './types'
import { saveNoteEmbedding, simulatedEmbed } from './db'
import { embedText, isGeminiConfigured } from './gemini'

/**
 * Strip HTML tags so embeddings / chat context see clean prose.
 * Remaining entities are collapsed to spaces (fine for retrieval).
 */
export function htmlToPlainText(html: string): string {
  const trimmed = html.trim()
  if (!trimmed) return ''
  if (!/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed
  return trimmed
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Index a note for RAG (diagram: Gemini Embed -> Store Data).
 * Best-effort - never fails the save/import request if embedding fails.
 */
export async function indexNoteEmbedding(note: Note): Promise<void> {
  const text = `${note.title}\n${htmlToPlainText(note.content)}`

  if (!isGeminiConfigured()) {
    await saveNoteEmbedding(note.id, note.userId, simulatedEmbed(text), { real: false })
    return
  }

  try {
    const vector = await embedText(text)
    await saveNoteEmbedding(note.id, note.userId, vector, { real: true })
  } catch (err) {
    console.error('Failed to index note embedding:', err)
  }
}
