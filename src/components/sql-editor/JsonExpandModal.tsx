import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import type { CopyResult } from '@/lib/result-clipboard'
import { Copy, Check, X } from 'lucide-react'
import { useState, useCallback, useMemo, useRef } from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Button } from '../ui/button'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { json } from '@codemirror/lang-json'
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'

const styles = stylex.create({
  popup: {
    position: 'relative',
    width: '100%',
    maxWidth: '42rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    boxShadow: 'var(--shadow-popup)',
  },
  row2: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  columnNameTitle: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 500 },
  copyToClipboardButton: {
    padding: '0.25rem',
    borderRadius: 'var(--radius)',
    color: {
      default: 'var(--color-gray-400)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-600)' },
    },
    transitionProperty:
      'color, background-color, border-color, outline-color, text-decoration-color, fill, stroke',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    transitionDuration: '150ms',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  check: { width: '1rem', height: '1rem', color: 'var(--color-green-500)' },
  copy: { width: '1rem', height: '1rem' },
  content: { paddingInline: '1rem' },
  scrollRegion: {
    backgroundColor: 'var(--color-gray-50)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    borderRadius: 'var(--radius-panel)',
    height: '60vh',
    overflow: 'auto',
  },
  row3: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '0.5rem',
    padding: '1rem',
    paddingTop: '0.5rem',
  },
})

const editorTheme = EditorView.theme({
  '&': {
    fontSize: '13px',
    backgroundColor: 'transparent',
    height: '100%',
  },
  '.cm-content': {
    padding: '12px',
    fontFamily: 'var(--font-mono)',
  },
  '.cm-line': {
    padding: '0',
  },
  '.cm-gutters': {
    display: 'none',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    overflow: 'auto',
  },
})

interface JsonExpandModalProps {
  copyResult: CopyResult | undefined
  open: boolean
  onClose: () => void
  value: unknown
  columnName: string
  onSave?: (newValue: string) => void
}

export function JsonExpandModal({ copyResult, open, onClose, value, columnName, onSave }: JsonExpandModalProps) {
  const [copied, setCopied] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
  const viewRef = useRef<EditorView | null>(null)

  const initialValue = useMemo(() => {
    if (value === null || value === undefined) return ''
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value
      return JSON.stringify(parsed, null, 2)
    } catch {
      return String(value)
    }
  }, [value])

  const initEditor = useCallback((container: HTMLDivElement | null) => {
    if (viewRef.current) {
      viewRef.current.destroy()
      viewRef.current = null
    }
    if (!container) return

    const state = EditorState.create({
      doc: initialValue,
      extensions: [
        EditorView.contentAttributes.of({ 'aria-label': 'JSON editor', tabindex: '0' }),
        json(),
        syntaxHighlighting(defaultHighlightStyle),
        editorTheme,
        EditorView.lineWrapping,
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            setHasChanges(update.state.doc.toString() !== initialValue)
          }
        }),
      ],
    })

    viewRef.current = new EditorView({ state, parent: container })
    requestAnimationFrame(() => viewRef.current?.focus())
  }, [initialValue])

  const handleCopy = useCallback(async () => {
    if (!copyResult) return
    const text = viewRef.current?.state.doc.toString() ?? initialValue
    await copyResult(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [initialValue, copyResult])

  const handleSave = useCallback(() => {
    if (onSave && viewRef.current) {
      onSave(viewRef.current.state.doc.toString())
      onClose()
    }
  }, [onSave, onClose])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            <div {...stylex.props(shared.modalHeading)}>
              <div {...stylex.props(styles.row2)}>
                <DialogPrimitive.Title {...stylex.props(styles.columnNameTitle)}>{columnName}</DialogPrimitive.Title>
                {copyResult && (
                  <button
                    onClick={handleCopy}
                    {...stylex.props(styles.copyToClipboardButton)}
                    title="Copy to clipboard"
                  >
                    {copied ? <Check {...stylex.props(styles.check)} /> : <Copy {...stylex.props(styles.copy)} />}
                  </button>
                )}
              </div>
              <button
                aria-label="Close"
                onClick={onClose}
                {...stylex.props(styles.copyToClipboardButton)}
              >
                <X {...stylex.props(styles.copy)} />
              </button>
            </div>
            <div {...stylex.props(styles.content)}>
              <div
                ref={initEditor}
                {...stylex.props(styles.scrollRegion)}
              />
            </div>
            <div {...stylex.props(styles.row3)}>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="default" size="sm" onClick={handleSave} disabled={!hasChanges}>
                Save
              </Button>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
