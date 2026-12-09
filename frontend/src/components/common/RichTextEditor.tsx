import { useCallback, useId, useRef, type ReactNode } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

/** Load existing note content: HTML as-is, plain text as paragraphs. */
function initialContent(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/<[a-z][\s\S]*>/i.test(trimmed)) return trimmed
  return trimmed
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('')
}

function ToolButton({
  onClick,
  active,
  disabled,
  title,
  children,
  wide,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-8 items-center justify-center rounded text-sm transition ${
        wide ? 'px-2.5 gap-1' : 'w-8'
      } ${
        active
          ? 'bg-indigo-100 text-indigo-700'
          : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <div className="mx-1 h-5 w-px shrink-0 bg-gray-200" />
}

function StyleSelect({ editor }: { editor: Editor }) {
  const id = useId()
  const value = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
          : 'p'

  return (
    <select
      id={id}
      value={value}
      onChange={(e) => {
        const v = e.target.value
        const chain = editor.chain().focus()
        if (v === 'p') chain.setParagraph().run()
        else chain.toggleHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 }).run()
      }}
      className="h-8 max-w-[8.5rem] rounded border border-gray-200 bg-white px-2 text-sm text-gray-800 hover:bg-gray-50"
      title="Paragraph style"
    >
      <option value="p">Normal text</option>
      <option value="h1">Heading 1</option>
      <option value="h2">Heading 2</option>
      <option value="h3">Heading 3</option>
    </select>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const setLink = useCallback(() => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Link URL', prev ?? 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }, [editor])

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-[#f8f9fa] px-2 py-1.5">
      <ToolButton title="Undo" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}>
        ↶
      </ToolButton>
      <ToolButton title="Redo" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}>
        ↷
      </ToolButton>
      <Divider />
      <StyleSelect editor={editor} />
      <Divider />
      <ToolButton title="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
        <span className="font-bold">B</span>
      </ToolButton>
      <ToolButton title="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <span className="italic">I</span>
      </ToolButton>
      <ToolButton title="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <span className="underline">U</span>
      </ToolButton>
      <ToolButton title="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <span className="line-through">S</span>
      </ToolButton>
      <ToolButton title="Highlight" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()}>
        <span className="rounded bg-yellow-200 px-0.5">H</span>
      </ToolButton>
      <Divider />
      <ToolButton title="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}>
        ≡
      </ToolButton>
      <ToolButton title="Align center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}>
        ≡̄
      </ToolButton>
      <ToolButton title="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}>
        ≡̄
      </ToolButton>
      <Divider />
      <ToolButton title="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        •
      </ToolButton>
      <ToolButton title="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        1.
      </ToolButton>
      <ToolButton title="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        “
      </ToolButton>
      <Divider />
      <ToolButton title="Insert link" active={editor.isActive('link')} onClick={setLink}>
        🔗
      </ToolButton>
      <ToolButton title="Code block" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        {'</>'}
      </ToolButton>
      <ToolButton title="Horizontal line" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        ―
      </ToolButton>
      <Divider />
      <ToolButton title="Clear formatting" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
        Tx
      </ToolButton>
    </div>
  )
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Start writing…',
}: RichTextEditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight,
      // allowBase64: imported .docx images are inlined as data URIs.
      Image.configure({ inline: true, allowBase64: true }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialContent(value),
    editorProps: {
      attributes: {
        class:
          'docs-page focus:outline-none min-h-[70vh] px-[3.5rem] py-[2.5rem] text-[15px] leading-[1.7] text-[#202124]',
      },
    },
    onUpdate: ({ editor: e }) => {
      onChangeRef.current(e.getHTML())
    },
  })

  if (!editor) {
    return (
      <div className="docs-page mx-auto min-h-[70vh] w-full max-w-[816px] text-sm text-gray-400">
        Loading editor…
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <div className="mx-auto w-full max-w-[816px] overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
        <Toolbar editor={editor} />
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
