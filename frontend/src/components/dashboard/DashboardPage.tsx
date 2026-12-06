import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotes } from '../../context/NotesContext'
import { Button } from '../common/Button'
import { NoteCard } from './NoteCard'

const ACCEPTED_TYPES = '.docx,.txt,.md'

export function DashboardPage() {
  const navigate = useNavigate()
  const { notes, loading, error, createNote, deleteNote, importFile } = useNotes()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  async function handleNewNote() {
    const note = await createNote({ title: '', content: '' })
    navigate(`/notes/${note.id}`)
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setImportError(null)
    setImporting(true)
    try {
      const result = await importFile(file)
      const note = await createNote(result)
      navigate(`/notes/${note.id}`)
    } catch {
      setImportError('File could not be imported. Use .docx, .txt or .md.')
    } finally {
      setImporting(false)
    }
  }

  async function handleDelete(id: string) {
    await deleteNote(id)
  }

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-600">
            Manage your notes, import files, or ask the AI chatbot.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleNewNote}>New Empty Note</Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()} loading={importing}>
            Import File
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES}
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>

      {importError && (
        <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {importError}
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold text-gray-900">Note Lists</h2>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="size-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          Loading notes...
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {!loading && !error && notes.length === 0 && (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-12 text-center">
          <p className="text-gray-600">No notes yet. Create one to get started.</p>
        </div>
      )}

      {notes.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onOpen={(id) => navigate(`/notes/${id}`)}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
