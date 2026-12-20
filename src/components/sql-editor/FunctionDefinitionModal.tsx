import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { SQLDefinition } from './schema/shared'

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
  row2: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  nameTitle: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 500 },
  button: { height: '2rem', paddingInline: '0.5rem' },
  x: { width: '1rem', height: '1rem' },
  scrollRegion: { paddingInline: '1rem', paddingBottom: '1rem', maxHeight: '70vh', overflow: 'auto' },
})

interface FunctionDefinitionModalProps {
  open: boolean
  onClose: () => void
  name: string
  schema: string
  definition: string
}

export function FunctionDefinitionModal({ open, onClose, name, schema, definition }: FunctionDefinitionModalProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            <div {...stylex.props(shared.modalHeading)}>
              <div {...stylex.props(styles.row2)}>
                <DialogPrimitive.Title {...stylex.props(styles.nameTitle)}>{name}</DialogPrimitive.Title>
                <Badge variant="muted">{schema}</Badge>
              </div>
              <Button variant="ghost" size="sm" onClick={onClose} xstyle={styles.button}>
                <X {...stylex.props(styles.x)} />
              </Button>
            </div>
            <div {...stylex.props(styles.scrollRegion)}>
              <SQLDefinition sql={definition} />
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
