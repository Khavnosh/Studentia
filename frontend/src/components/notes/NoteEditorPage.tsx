import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useNotes } from '../../context/NotesContext'
import { exportNoteAsMarkdown, getNote } from '../../services/notes'
import type { Note } from '../../types'
import { Button } from '../common/Button'
import { Input, TextArea } from '../common/Input'
import { ChatPanel } from '../chat/ChatPanel'

export function NoteEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { updateNote } = useNotes()

  const [note, setNote] = useState<Note | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    getNote(id).then((n) => {
      if (!n) {
        setError('Note not found')
        return
      }
      setNote(n)
      setTitle(n.title)
      setContent(n.content)
    })
  }, [id])

  async function handleSave() {
    if (!note) return
    setSaving(true)
    setError(null)
    try {
      const updated = await updateNote(note.id, { title, content })
      setNote(updated)
      setEditing(false)
      setSavedAt(new Date().toLocaleTimeString())
    } catch {
      setError('Failed to save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function handleExport() {
    if (!note) return
    exportNoteAsMarkdown({ ...note, title, content })
  }

  if (error && !note) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4">
        <p className="text-gray-600">{error}</p>
        <Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
      </div>
    )
  }

  if (!note) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <span className="size-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex h-svh">
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={() => navigate('/dashboard')}>
              ← Back
            </Button>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                {title || 'Untitled'}
              </h1>
              {savedAt && (
                <p className="text-xs text-green-600">Saved at {savedAt}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {editing ? (
              <>
                <Button variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button onClick={handleSave} loading={saving}>
                  Save
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={handleExport}>
                  Export File
                </Button>
                <Button onClick={() => setEditing(true)}>Edit Mode</Button>
              </>
            )}
          </div>
        </header>

        {error && (
          <div className="mx-6 mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-auto p-6">
          {editing ? (
            <div className="mx-auto flex max-w-3xl flex-col gap-4">
              <Input
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title"
              />
              <TextArea
                label="Content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={20}
                placeholder="Start writing..."
              />
            </div>
          ) : (
            <article className="mx-auto max-w-3xl">
              <p className="whitespace-pre-wrap text-gray-800">{content || 'Empty note'}</p>
            </article>
          )}
        </div>
      </div>

      <ChatPanel noteContext={content} />
    </div>
  )
}
