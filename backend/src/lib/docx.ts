import mammoth from 'mammoth'

/**
 * Convert a .docx buffer to HTML, preserving document structure the editor
 * can render: headings, bold/italic/strike, lists, blockquotes, links, and
 * images (inlined as data URIs so no extra upload step is needed).
 */
export async function extractDocxHtml(buffer: Buffer): Promise<string> {
  const result = await mammoth.convertToHtml(
    { buffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const base64 = await image.read('base64')
        return {
          src: `data:${image.contentType};base64,${base64}`,
        }
      }),
    },
  )

  return result.value
    .replace(/\r\n/g, '\n')
    .replace(/<p>\s*<\/p>/g, '')
    .trim()
}

/**
 * Plain-text fallback used when the note body is treated as prose
 * (embeddings / chat context strip HTML themselves).
 */
export async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer })
  return result.value
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
