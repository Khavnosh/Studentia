import { htmlToPlainText } from '../../lib/richText'
import type { Note } from '../../types'

interface NoteCardProps {
  note: Note
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}

export function NoteCard({ note, onOpen, onDelete }: NoteCardProps) {
  return (
    <li className="group rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <button
        type="button"
        className="w-full text-left"
        onClick={() => onOpen(note.id)}
      >
        <h3 className="font-medium text-gray-900 group-hover:text-indigo-600">
          {note.title || 'Untitled'}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-gray-600">
          {htmlToPlainText(note.content) || 'No content'}
        </p>
        <p className="mt-2 text-xs text-gray-400">
          Updated {new Date(note.updatedAt).toLocaleDateString()}
        </p>
      </button>
      <button
        type="button"
        className="mt-2 text-xs text-red-600 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={() => onDelete(note.id)}
      >
        Delete
      </button>
    </li>
  )
}
