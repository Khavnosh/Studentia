import { getTokenFromRequest } from '@/lib/auth'
import { listNotesByUser } from '@/lib/db'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

/**
 * Placeholder chat — simulates the RAG pipeline from the flow diagram:
 *
 *   request → Gemini embed → similarity search (PGVector) → AI query → response
 *
 * Each step is logged and simulated with lightweight heuristics.
 * TODO: replace with real Gemini + pgvector calls.
 */
export async function POST(req: Request) {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const body = await req.json().catch(() => null)
  if (!body?.message || typeof body.message !== 'string') {
    return corsError('message is required', 400)
  }

  const question = body.message.trim()
  if (!question) return corsError('message is required', 400)

  // ── Step 1: "Gemini embed" (simulated) ──────────────────────────
  const embedding = simulatedEmbed(question)

  // ── Step 2: "Similarity search PGVector" (simulated) ───────────
  const notes = listNotesByUser(payload.sub)
  const ranked = notes
    .map((note) => ({
      note,
      score: cosineSimilarity(embedding, simulatedEmbed(`${note.title} ${note.content}`)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)

  // ── Step 3: "AI query" (simulated) ─────────────────────────────
  const context = ranked.map((r) => `${r.note.title}: ${r.note.content}`).join('\n')
  const reply = generateReply(question, context, ranked.length > 0)

  return corsJson({ reply })
}

/** Deterministic pseudo-embedding: character-frequency vector, normalized. */
function simulatedEmbed(text: string, dims = 32): number[] {
  const vec = new Array(dims).fill(0)
  for (let i = 0; i < text.length; i++) {
    vec[i % dims] += text.charCodeAt(i) / 128
  }
  const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1
  return vec.map((v) => v / mag)
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i]
  return dot
}

function generateReply(question: string, context: string, hasContext: boolean): string {
  if (!hasContext) {
    return (
      `I searched your notes but found no relevant context for "${question}". ` +
      `Try creating some notes first, then ask again.`
    )
  }
  return (
    `(placeholder AI) Based on your notes, here's what I found about "${question}":\n\n` +
    `${context.slice(0, 500)}${context.length > 500 ? '...' : ''}\n\n` +
    `This is a placeholder response. Once the Gemini API is connected, ` +
    `this will return a real answer grounded in the retrieved context above.`
  )
}
