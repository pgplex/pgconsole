import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import { X } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Button } from '../ui/button'
import { FileDiff } from '@pierre/diffs/react'
import { parseDiffFromFile } from '@pierre/diffs'
import type { FileContents } from '@pierre/diffs'

const styles = stylex.create({
  popup: {
    position: 'relative',
    width: '100%',
    maxWidth: '56rem',
    borderRadius: '0',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  },
  titleTitle: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 500 },
  compactRow: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  button: { height: '2rem', paddingInline: '0.5rem' },
  x: { width: '1rem', height: '1rem', marginRight: '0.25rem' },
  applyChangesButton: { height: '2rem' },
  description: { paddingInline: '1rem', paddingBottom: '1rem' },
  scrollRegion: {
    backgroundColor: 'var(--color-gray-50)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    borderRadius: '0',
    maxHeight: '60vh',
    overflow: 'auto',
  },
  noChangesDetectedBlock: { textAlign: 'center', paddingBlock: '2rem', color: 'var(--color-gray-500)' },
})

interface DiffPreviewModalProps {
  open: boolean
  onClose: () => void
  onApply: () => void
  original: string
  modified: string
  title?: string
}

export function DiffPreviewModal({
  open,
  onClose,
  onApply,
  original,
  modified,
  title = 'Review Changes',
}: DiffPreviewModalProps) {
  // Handle ESC key
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  // Create diff metadata
  const fileDiff = useMemo(() => {
    const oldFile: FileContents = {
      name: 'original',
      contents: original,
      lang: 'sql',
    }
    const newFile: FileContents = {
      name: 'modified',
      contents: modified,
      lang: 'sql',
    }
    return parseDiffFromFile(oldFile, newFile)
  }, [original, modified])

  // Check if there are actual changes
  const hasChanges = fileDiff.hunks.length > 0

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            <div {...stylex.props(shared.modalHeading)}>
              <DialogPrimitive.Title {...stylex.props(styles.titleTitle)}>{title}</DialogPrimitive.Title>
              <div {...stylex.props(styles.compactRow)}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  xstyle={styles.button}
                >
                  <X {...stylex.props(styles.x)} />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={onApply}
                  disabled={!hasChanges}
                  xstyle={styles.applyChangesButton}
                >
                  Apply Changes
                </Button>
              </div>
            </div>
            <div {...stylex.props(styles.description)}>
              {hasChanges ? (
                <div {...stylex.props(styles.scrollRegion)}>
                  <FileDiff
                    fileDiff={fileDiff}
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
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
