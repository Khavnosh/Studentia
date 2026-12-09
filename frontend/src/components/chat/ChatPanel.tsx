import { useState, type FormEvent } from 'react'
import { createChatMessage, sendChatMessage } from '../../services/chat'
import { chatTextToHtml } from '../../lib/richText'
import type { ChatMessage } from '../../types'
import { Button } from '../common/Button'

export function ChatPanel({ noteContext }: { noteContext: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || sending) return

    const userMsg = createChatMessage('user', text)
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    try {
      const reply = await sendChatMessage(
        noteContext ? `${text}\n\nContext:\n${noteContext}` : text,
      )
      setMessages((prev) => [...prev, createChatMessage('assistant', reply)])
    } catch {
      setMessages((prev) => [
        ...prev,
        createChatMessage('assistant', 'Sorry, something went wrong. Try again.'),
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <aside className="flex h-full w-80 flex-col border-l border-gray-200 bg-white">
      <div className="border-b border-gray-200 px-4 py-3">
        <h2 className="font-semibold text-gray-900">AI Chatbot</h2>
        <p className="text-xs text-gray-500">
          Ask questions about your notes (RAG via Gemini + PGVector)
        </p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-gray-500">
            Ask anything — the assistant searches your notes for relevant context.
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] rounded-lg px-3 py-2 text-sm [&_p]:my-0 [&_p+p]:mt-2 [&_code]:rounded [&_code]:bg-black/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.85em] [&_strong]:font-semibold ${
              m.role === 'user'
                ? 'ml-auto whitespace-pre-wrap bg-indigo-600 text-white'
                : 'space-y-0 bg-gray-100 leading-relaxed text-gray-900'
            }`}
          >
            {m.role === 'assistant' ? (
              <div
                // Model output is escaped + tag-wrapped by chatTextToHtml first.
                dangerouslySetInnerHTML={{ __html: chatTextToHtml(m.content) }}
              />
            ) : (
              m.content
            )}
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span className="size-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            Searching notes...
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2 border-t border-gray-200 p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question..."
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-2 focus:outline-indigo-500"
        />
        <Button type="submit" loading={sending} disabled={!input.trim()}>
          Send
        </Button>
      </form>
    </aside>
  )
}
