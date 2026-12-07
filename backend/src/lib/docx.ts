import mammoth from 'mammoth'

/**
 * Extract plain text from a .docx buffer.
 * Returns cleaned paragraphs suitable for a note body.
 */
export async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer })
  return result.value
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
