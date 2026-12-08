/**
 * Groq API client (chat generation only — embeddings stay on Gemini).
 *
 * Groq's LPU inference is much faster than GPU-hosted models, which keeps
 * generation well inside Vercel's serverless timeout.
 *
 * Reads GROQ_API_KEY from the environment.
 */

const API_BASE = 'https://api.groq.com/openai/v1'
const MODEL = process.env.GROQ_GENERATION_MODEL ?? 'llama-3.3-70b-versatile'

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY)
}

function apiKey(): string {
  const key = process.env.GROQ_API_KEY
  if (!key) throw new Error('GROQ_API_KEY is not set')
  return key
}

/** Generate a grounded chat reply from a question + retrieved note context. */
export async function generateReply(question: string, context: string): Promise<string> {
  const system =
    'You are Studentia, a study assistant. Answer the student question using ONLY the provided notes context. ' +
    'If the context is insufficient, say so briefly. Be concise and clear.'

  const prompt = context
    ? `${system}\n\n--- NOTES CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nQuestion: ${question}`
    : `${system}\n\nThe student has no notes yet.\n\nQuestion: ${question}`

  const res = await fetch(`${API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Groq generate failed (${res.status}): ${detail.slice(0, 200)}`)
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const text = data.choices?.[0]?.message?.content
  if (!text?.trim()) throw new Error('Groq generate returned an empty reply')
  return text.trim()
}
