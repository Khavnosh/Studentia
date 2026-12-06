import { api } from './api'
import type { ChatMessage } from '../types'

/**
 * Sends a chat message. The backend runs the RAG pipeline:
 * request → Gemini embed → similarity search (PGVector) → AI query → response.
 */
export async function sendChatMessage(message: string): Promise<string> {
  const { reply } = await api<{ reply: string }>('/chat', {
    method: 'POST',
    body: JSON.stringify({ message }),
  })
  return reply
}

export function createChatMessage(role: ChatMessage['role'], content: string): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}
