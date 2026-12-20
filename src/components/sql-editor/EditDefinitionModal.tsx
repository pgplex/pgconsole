import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import { cn } from '@/lib/utils'
import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { Button } from '../ui/button'
import { FileDiff } from '@pierre/diffs/react'
import { parseDiffFromFile } from '@pierre/diffs'
import type { FileContents } from '@pierre/diffs'
import { pgHighlight } from './pg-highlight'
import { useSqlModuleReady, editorTheme } from './schema/shared'

const styles = stylex.create({
  popup: {
    position: 'relative',
    width: '100%',
    maxWidth: '56rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    boxShadow: 'var(--shadow-popup)',
    display: 'flex',
    flexDirection: 'column',
    height: '70vh',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '1rem',
    paddingBottom: '0.5rem',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-100)',
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-500)',
  },
  activeStep: { color: 'var(--color-gray-900)', fontWeight: 500 },
  chevronRight: { width: '1rem', height: '1rem' },
  button: { height: '2rem', width: '2rem', padding: '0' },
  editor: { flex: '1 1 0%', padding: '1rem', overflow: 'hidden', minHeight: '0' },
  scrollRegion: {
    height: '100%',
    backgroundColor: 'var(--color-white)',
    borderRadius: 'var(--radius)',
    borderWidth: '1px',
    borderColor: { default: 'var(--input)', ':focus-within': 'var(--ring)' },
    overflow: 'auto',
  },
  scrollRegion2: { height: '100%', overflow: 'auto' },
  surface: {
    backgroundColor: 'var(--color-gray-50)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    borderRadius: 'var(--radius-panel)',
    overflow: 'hidden',
    height: '100%',
  },
  noChangesDetectedBlock: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: 'var(--color-gray-500)',
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    padding: '1rem',
    paddingTop: '0.5rem',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-100)',
  },
  applyErrorBlock: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-red-600)',
    backgroundColor: 'var(--color-red-50)',
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    borderRadius: 'var(--radius-panel)',
  },
  row2: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  chevronLeft: { width: '1rem', height: '1rem', marginRight: '0.25rem' },
  row3: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  previewChangesChevronRight: { width: '1rem', height: '1rem', marginLeft: '0.25rem' },
})

interface EditDefinitionModalProps {
  open: boolean
  onClose: () => void
  onApply: (sql: string) => void
  original: string
  objectType?: 'function' | 'procedure'
  isApplying?: boolean
  applyError?: string | null
}

export function EditDefinitionModal({
  open,
  onClose,
  onApply,
  original,
  objectType = 'function',
  isApplying = false,
  applyError = null,
}: EditDefinitionModalProps) {
  const [step, setStep] = useState<'edit' | 'preview'>('edit')
  const [editedSql, setEditedSql] = useState(original)
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const editedSqlRef = useRef(editedSql)
  const moduleReady = useSqlModuleReady()

  // Keep ref in sync with state
  editedSqlRef.current = editedSql

  // Reset state when modal opens
  useEffect(() => {
    if (open) {
      setStep('edit')
      setEditedSql(original)
      editedSqlRef.current = original
    }
  }, [open, original])

  // Create editor when in edit step and container is mounted
  useEffect(() => {
    if (!open || step !== 'edit' || !containerEl || !moduleReady) return

    viewRef.current?.destroy()

    const state = EditorState.create({
      doc: editedSqlRef.current || original,
      extensions: [
        EditorView.contentAttributes.of({ 'aria-label': 'Edit SQL definition', tabindex: '0' }),
        EditorView.editable.of(true),
        lineNumbers(),
        pgHighlight(),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const newSql = update.state.doc.toString()
            setEditedSql(newSql)
            editedSqlRef.current = newSql
          }
        }),
        editorTheme(true),
      ],
    })

    viewRef.current = new EditorView({ state, parent: containerEl })
    viewRef.current.focus()

    return () => {
      viewRef.current?.destroy()
      viewRef.current = null
    }
  }, [open, step, moduleReady, original, containerEl]) // eslint-disable-line react-hooks/exhaustive-deps

  // Compute diff for preview step
  const diffData = useMemo(() => {
    if (step !== 'preview') return null
    const oldFile: FileContents = { name: 'original', contents: original, lang: 'sql' }
    const newFile: FileContents = { name: 'modified', contents: editedSql, lang: 'sql' }
    return parseDiffFromFile(oldFile, newFile)
  }, [step, original, editedSql])

  const hasChanges = editedSql !== original
  const hasDiffChanges = diffData ? diffData.hunks.length > 0 : false
  const editStepLabel = objectType === 'procedure' ? 'Edit procedure' : 'Edit function'

  // Callback ref to track container mount
  const containerRef = useCallback((node: HTMLDivElement | null) => setContainerEl(node), [])

  const handleClose = () => !isApplying && onClose()

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            {/* Header */}
            <div {...stylex.props(styles.row)}>
              <DialogPrimitive.Title {...stylex.props(styles.title)}>
                <span className={cn(step === 'edit' ? styles.activeStep : undefined)}>
                  1. {editStepLabel}
                </span>
                <ChevronRight {...stylex.props(styles.chevronRight)} />
                <span className={cn(step === 'preview' ? styles.activeStep : undefined)}>
                  2. Preview
                </span>
              </DialogPrimitive.Title>
              <Button variant="ghost" size="sm" aria-label="Close" onClick={handleClose} xstyle={styles.button}>
                <X {...stylex.props(styles.chevronRight)} />
              </Button>
            </div>

            {/* Content */}
            <div {...stylex.props(styles.editor)}>
              {step === 'edit' ? (
                <div
                  ref={containerRef}
                  {...stylex.props(styles.scrollRegion)}
                />
              ) : (
                <div {...stylex.props(styles.scrollRegion2)}>
                  {hasDiffChanges && diffData ? (
                    <div {...stylex.props(styles.surface)}>
                      <FileDiff
                        fileDiff={diffData}
                        options={{
                          diffStyle: 'split',
                          theme: 'github-light',
                          disableFileHeader: true,
                          overflow: 'scroll',
                        }}
                      />
                    </div>
                  ) : (
                    <div {...stylex.props(styles.noChangesDetectedBlock)}>
                      No changes detected
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div {...stylex.props(styles.column)}>
              {applyError && (
                <div {...stylex.props(styles.applyErrorBlock)}>
                  {applyError}
                </div>
              )}
              <div {...stylex.props(styles.row2)}>
                <div>
                  {step === 'preview' && (
                    <Button variant="outline" size="sm" onClick={() => setStep('edit')} disabled={isApplying}>
                      <ChevronLeft {...stylex.props(styles.chevronLeft)} />
                      Back to Edit
                    </Button>
                  )}
                </div>
                <div {...stylex.props(styles.row3)}>
                  <Button variant="outline" size="sm" onClick={handleClose} disabled={isApplying}>
                    Cancel
                  </Button>
                  {step === 'edit' ? (
                    <Button size="sm" onClick={() => setStep('preview')} disabled={!hasChanges}>
                      Preview Changes
                      <ChevronRight {...stylex.props(styles.previewChangesChevronRight)} />
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => onApply(editedSql)} disabled={!hasDiffChanges || isApplying}>
                      {isApplying ? 'Applying...' : 'Apply Changes'}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
