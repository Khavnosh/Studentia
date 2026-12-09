import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useNotes } from '../../context/NotesContext'
import { exportNoteAsMarkdown, getNote } from '../../services/notes'
import { htmlToPlainText } from '../../lib/richText'
import type { Note } from '../../types'
import { Button } from '../common/Button'
import { RichTextEditor } from '../common/RichTextEditor'
import { ChatPanel } from '../chat/ChatPanel'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function NoteEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { updateNote } = useNotes()

  const [note, setNote] = useState<Note | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [error, setError] = useState<string | null>(null)

  const dirtyRef = useRef(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ title: '', content: '' })
  latest.current = { title, content }

  const persist = useCallback(async () => {
    if (!note || !dirtyRef.current) return
    const { title: t, content: c } = latest.current
    setSaveState('saving')
    try {
      const updated = await updateNote(note.id, { title: t, content: c })
      setNote(updated)
      dirtyRef.current = false
      setSaveState('saved')
    } catch (err) {
      setSaveState('error')
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to save. Please try again.',
      )
    }
  }, [note, updateNote])

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true
    setSaveState('idle')
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      void persist()
    }, 800)
  }, [persist])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getNote(id).then((n) => {
      if (cancelled) return
      if (!n) {
        setError('Note not found')
        return
      }
      setNote(n)
      setTitle(n.title)
      setContent(n.content)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  // Flush pending autosave on unmount / navigation
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
      if (dirtyRef.current) void persist()
    }
  }, [persist])

  function handleExport() {
    if (!note) return
    exportNoteAsMarkdown({ ...note, title: latest.current.title, content: latest.current.content })
  }

  function handleTitleChange(value: string) {
    setTitle(value)
    scheduleSave()
  }

  function handleContentChange(html: string) {
    setContent(html)
    scheduleSave()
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
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" onClick={() => navigate('/dashboard')}>
              ← Back
            </Button>
            <div className="min-w-0">
              <p className="truncate text-sm text-gray-800">{title || 'Untitled'}</p>
              <p
                className={`text-xs ${
                  saveState === 'error'
                    ? 'text-red-600'
                    : saveState === 'saved'
                      ? 'text-green-600'
                      : 'text-gray-500'
                }`}
              >
                {saveState === 'saving'
                  ? 'Saving…'
                  : saveState === 'saved'
                    ? 'All changes saved'
                    : saveState === 'error'
                      ? 'Save failed'
                      : 'Editing'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleExport}>
              Export File
            </Button>
          </div>
        </header>

        {error && (
          <div className="border-b border-red-100 bg-red-50 px-6 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-auto bg-[#f1f3f4] py-6">
          <div className="mx-auto mb-3 w-full max-w-[816px]">
            <input
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Untitled document"
              aria-label="Document title"
              className="docs-title w-full rounded-t-md border border-b-0 border-gray-200 bg-white px-[3.5rem] pt-8 pb-2 text-3xl font-normal text-[#202124] outline-none placeholder:text-gray-400"
            />
          </div>
          <RichTextEditor
            key={note.id}
            value={content}
            onChange={handleContentChange}
            placeholder="Start typing, or paste your notes here…"
          />
        </div>
      </div>

      <ChatPanel noteContext={htmlToPlainText(content)} />
    </div>
  )
}
