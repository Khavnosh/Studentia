import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import * as notesService from '../services/notes'
import type { ImportFileResult, Note } from '../types'

interface NotesContextValue {
  notes: Note[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  createNote: (data: Pick<Note, 'title' | 'content'>) => Promise<Note>
  updateNote: (id: string, data: Pick<Note, 'title' | 'content'>) => Promise<Note>
  deleteNote: (id: string) => Promise<void>
  importFile: (file: File) => Promise<ImportFileResult>
}

const NotesContext = createContext<NotesContextValue | null>(null)

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setNotes(await notesService.listNotes())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load notes')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const createNote = useCallback(async (data: Pick<Note, 'title' | 'content'>) => {
    const note = await notesService.createNote(data)
    setNotes((prev) => [note, ...prev])
    return note
  }, [])

  const updateNote = useCallback(
    async (id: string, data: Pick<Note, 'title' | 'content'>) => {
      const note = await notesService.updateNote(id, data)
      setNotes((prev) => prev.map((n) => (n.id === id ? note : n)))
      return note
    },
    [],
  )

  const deleteNote = useCallback(async (id: string) => {
    await notesService.deleteNote(id)
    setNotes((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const importFile = useCallback(async (file: File) => {
    const result = await notesService.importFile(file)
    return result
  }, [])

  const value = useMemo(
    () => ({
      notes,
      loading,
      error,
      refresh,
      createNote,
      updateNote,
      deleteNote,
      importFile,
    }),
    [notes, loading, error, refresh, createNote, updateNote, deleteNote, importFile],
  )

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
}

export function useNotes(): NotesContextValue {
  const ctx = useContext(NotesContext)
  if (!ctx) throw new Error('useNotes must be used within NotesProvider')
  return ctx
}
