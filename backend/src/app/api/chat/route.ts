import { getTokenFromRequest } from '@/lib/auth'
import { getNote } from '@/lib/db'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import {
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
 * AI chatbot scoped to the currently open note.
 *
 * Request: { message, noteId } — answers use only that note's content.
 */
export const POST = instrument('/api/chat', 'POST', async (req: Request) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const body = await req.json().catch(() => null)
  if (!body || typeof body.message !== 'string') {
    return corsError('message is required', 400)
  }
  if (typeof body.noteId !== 'string' || !body.noteId) {
    return corsError('noteId is required', 400)
  }

  const question = body.message.trim()
  if (!question) return corsError('message is required', 400)

  const note = await getNote(body.noteId, payload.sub)
  if (!note) return corsError('Note not found', 404)

  const context = `# ${note.title}\n${htmlToPlainText(note.content)}`

  try {
    const source = isGroqConfigured() ? 'groq' : isGeminiConfigured() ? 'gemini' : 'simulated'
    let reply: string

    if (source === 'simulated') {
      reply = generateSimulatedReply(question, context)
    } else if (source === 'groq') {
      reply = await groqGenerate(question, context)
    } else {
      reply = await geminiGenerate(question, context)
    }

    chatRequestsTotal.inc({ source })
    chatRetrievedNotes.observe(1)
    return corsJson({ reply, source, retrieved: 1 })
  } catch (err) {
    console.error('AI generation failed, falling back:', err)
    const reply = generateSimulatedReply(question, context)
    chatRequestsTotal.inc({ source: 'simulated' })
    chatRetrievedNotes.observe(1)
    return corsJson({
      reply,
      source: 'simulated',
      retrieved: 1,
      debug: { gemini: isGeminiConfigured(), groq: isGroqConfigured() },
    })
  }
})

function generateSimulatedReply(question: string, context: string): string {
  return (
    `(simulated AI — set GEMINI_API_KEY / GROQ_API_KEY for real answers) ` +
    `Based on this note, here's what I found about "${question}":\n\n` +
    `${context.slice(0, 500)}${context.length > 500 ? '...' : ''}`
  )
}
