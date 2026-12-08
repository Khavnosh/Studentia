import { getTokenFromRequest } from '@/lib/auth'
import { matchNotesByEmbedding, simulatedEmbed } from '@/lib/db'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import {
  embedText,
  generateReply as geminiGenerate,
  isGeminiConfigured,
} from '@/lib/gemini'
import {
  generateReply as groqGenerate,
  isGroqConfigured,
} from '@/lib/groq'
import { htmlToPlainText } from '@/lib/rag'
import { chatRequestsTotal, chatRetrievedNotes, instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

/**
 * AI chatbot request — the diagram pipeline:
 *
 *   AI Chatbot Request → Gemini Embed → Similarity Search PGVector → AI Query → Show Response
 *
 * Embeddings always use Gemini. Generation prefers Groq (fast LPU inference)
 * when GROQ_API_KEY is set, then falls back to Gemini, then to simulated.
 */
export const POST = instrument('/api/chat', 'POST', async (req: Request) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const body = await req.json().catch(() => null)
  if (!body || typeof body.message !== 'string') {
    return corsError('message is required', 400)
  }

  const question = body.message.trim()
  if (!question) return corsError('message is required', 400)

  // Step 1: embed the question (Gemini)
  // Step 2: similarity search over stored note embeddings
  // Step 3: grounded generation (Groq preferred, Gemini fallback)

  if (isGeminiConfigured()) {
    try {
      const questionVec = await embedText(question)
      const ranked = await matchNotesByEmbedding(payload.sub, questionVec, 3)
      const context = ranked
        .map((r) => `# ${r.note.title}\n${htmlToPlainText(r.note.content)}`)
        .join('\n\n')

      const source = isGroqConfigured() ? 'groq' : 'gemini'
      const reply = isGroqConfigured()
        ? await groqGenerate(question, context)
        : await geminiGenerate(question, context)

      chatRequestsTotal.inc({ source })
      chatRetrievedNotes.observe(ranked.length)
      return corsJson({ reply, source, retrieved: ranked.length })
    } catch (err) {
      console.error('AI pipeline failed, falling back:', err)
      // fall through to simulated path
    }
  }

  const ranked = await matchNotesByEmbedding(payload.sub, simulatedEmbed(question), 3)
  const context = ranked
    .map((r) => `# ${r.note.title}\n${htmlToPlainText(r.note.content)}`)
    .join('\n\n')
  const reply = generateSimulatedReply(question, context, ranked.length > 0)
  chatRequestsTotal.inc({ source: 'simulated' })
  chatRetrievedNotes.observe(ranked.length)
  return corsJson({ reply, source: 'simulated', retrieved: ranked.length, debug: { gemini: isGeminiConfigured(), groq: isGroqConfigured() } })
})

function generateSimulatedReply(question: string, context: string, hasContext: boolean): string {
  if (!hasContext) {
    return (
      `I searched your notes but found no relevant context for "${question}". ` +
      `Add or edit notes and try again.`
    )
  }
  return (
    `(simulated AI — set GEMINI_API_KEY for real answers) Based on your notes, ` +
    `here's what I found about "${question}":\n\n` +
    `${context.slice(0, 500)}${context.length > 500 ? '...' : ''}`
  )
}
