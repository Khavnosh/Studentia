import { getTokenFromRequest } from '@/lib/auth'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

const ALLOWED_EXTENSIONS = ['.docx', '.txt', '.md']

/**
 * File import (.docx, .txt, .md).
 * For now: .txt/.md are read directly; .docx returns a placeholder.
 * TODO: add a docx parser (e.g. mammoth) when backend is deployed.
 */
export async function POST(req: Request) {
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

  const title = file.name.replace(/\.[^.]+$/, '')

  if (ext === '.txt' || ext === '.md') {
    const content = await file.text()
    return corsJson({ title, content })
  }

  // .docx — placeholder until a parser is added
  return corsJson({
    title,
    content: `[Imported from ${file.name} — docx parsing not yet implemented]`,
  })
}
