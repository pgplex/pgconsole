import * as stylex from '@stylexjs/stylex'
import { cn } from '@/lib/utils'

const styles = stylex.create({
  handle: {
    position: 'relative',
    zIndex: 1,
    flexShrink: 0,
    backgroundColor: {
      default: 'var(--color-gray-200)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-blue-300)' },
    },
  },
  // Keep the drag target wider than the visible divider.
  target: { position: 'absolute', inset: '-3px' },
  dragging: { backgroundColor: 'var(--primary)' },
  horizontal: { height: '1px', cursor: 'row-resize' },
  vertical: { width: '1px', cursor: 'col-resize' },
})

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical'
  isDragging?: boolean
  onMouseDown: (e: React.MouseEvent) => void
}

export function ResizeHandle({ direction, isDragging, onMouseDown }: ResizeHandleProps) {
  return (
    <div
      onMouseDown={onMouseDown}
      className={cn(styles.handle, isDragging && styles.dragging, direction === 'horizontal' ? styles.horizontal : styles.vertical)}
    >
      <div {...stylex.props(styles.target)} />
    </div>
  )
}
