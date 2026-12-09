import { getTokenFromRequest } from '@/lib/auth'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import { extractDocxHtml } from '@/lib/docx'
import { instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

const ALLOWED_EXTENSIONS = ['.docx', '.txt', '.md']
const MAX_FILE_BYTES = 5 * 1024 * 1024 // 5 MB

/**
 * File import (.docx, .txt, .md).
 * Diagram gate: "File Valid?" — type + size checked before parse.
 */
export const POST = instrument('/api/notes/import', 'POST', async (req: Request) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const formData = await req.formData().catch(() => null)
  const file = formData?.get('file')
  if (!(file instanceof File)) {
    return corsError('A file is required (field name: file)', 400)
  }

  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return corsError('File type not allowed. Use .docx, .txt or .md', 400)
  }

  if (file.size > MAX_FILE_BYTES) {
    return corsError('File too large (max 5 MB)', 400)
  }

  const title = file.name.replace(/\.[^.]+$/, '')

  if (ext === '.txt' || ext === '.md') {
    const content = await file.text()
    if (!content.trim()) {
      return corsError('File is empty', 400)
    }
    return corsJson({ title, content: content.trim() })
  }

  // .docx — keep headings/emphasis/lists/images as HTML for the TipTap editor.
  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const content = await extractDocxHtml(buffer)
    if (!content.trim() || !content.replace(/<[^>]+>/g, '').trim()) {
      return corsError('Could not extract any content from this .docx file', 400)
    }
    return corsJson({ title, content })
  } catch {
    return corsError('Invalid or corrupted .docx file', 400)
  }
})
