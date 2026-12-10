import { api } from './api'
import type { ChatMessage } from '../types'

/**
 * Sends a chat message scoped to one note. The backend answers from that note only.
 */
export async function sendChatMessage(message: string, noteId: string): Promise<string> {
  const { reply } = await api<{ reply: string }>('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, noteId }),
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
