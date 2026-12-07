/**
 * Gemini API client (embeddings + chat generation).
 *
 * Pipeline from the architecture diagram:
 *   request → Gemini embed → similarity search (pgvector) → AI query → response
 *
 * Reads GEMINI_API_KEY from the environment. When absent, callers should
 * fall back to the local simulated pipeline so the app still runs standalone.
 */

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta'
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-001'
const GENERATION_MODEL = process.env.GEMINI_GENERATION_MODEL ?? 'gemini-3.5-flash'

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY)
}

function apiKey(): string {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is not set')
  return key
}

/** Embed free text into a vector via Gemini. */
export async function embedText(text: string): Promise<number[]> {
  const res = await fetch(
    `${API_BASE}/models/${EMBEDDING_MODEL}:embedContent?key=${apiKey()}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${EMBEDDING_MODEL}`,
        content: { parts: [{ text }] },
        outputDimensionality: 768,
      }),
    },
  )
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Gemini embed failed (${res.status}): ${detail.slice(0, 200)}`)
  }
  const data = (await res.json()) as { embedding?: { values?: number[] } }
  const values = data.embedding?.values
  if (!values?.length) throw new Error('Gemini embed returned an empty vector')
  return values
}

/** Generate a grounded chat reply from a question + retrieved note context. */
export async function generateReply(question: string, context: string): Promise<string> {
  const system =
    'You are Studentia, a study assistant. Answer the student question using ONLY the provided notes context. ' +
    'If the context is insufficient, say so briefly. Be concise and clear.'

  const prompt = context
    ? `${system}\n\n--- NOTES CONTEXT ---\n${context}\n--- END CONTEXT ---\n\nQuestion: ${question}`
    : `${system}\n\nThe student has no notes yet.\n\nQuestion: ${question}`

  const res = await fetch(
    `${API_BASE}/models/${GENERATION_MODEL}:generateContent?key=${apiKey()}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 800 },
      }),
    },
  )
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Gemini generate failed (${res.status}): ${detail.slice(0, 200)}`)
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
  if (!text?.trim()) throw new Error('Gemini generate returned an empty reply')
  return text.trim()
}

/** Cosine similarity for two equal-length vectors. */
export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length)
  let dot = 0
  let magA = 0
  let magB = 0
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i]
    magA += a[i] * a[i]
    magB += b[i] * b[i]
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB)
  return denom === 0 ? 0 : dot / denom
}
