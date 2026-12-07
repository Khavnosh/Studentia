import TurndownService from 'turndown'

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})

/** Convert note HTML (or plain text) to markdown for export. */
export function htmlToMarkdown(html: string): string {
  const trimmed = html.trim()
  if (!trimmed) return ''
  if (!/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed
  return turndown.turndown(trimmed)
}

/** Plain text for chat context / embeddings (strips tags, collapses blank lines). */
export function htmlToPlainText(html: string): string {
  const trimmed = html.trim()
  if (!trimmed) return ''
  if (!/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed
  const withBreaks = trimmed
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '\n')
  const el = document.createElement('div')
  el.innerHTML = withBreaks
  return (el.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}
