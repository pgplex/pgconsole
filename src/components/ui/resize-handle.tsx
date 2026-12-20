import * as stylex from '@stylexjs/stylex'
import { cn } from '@/lib/utils'

const styles = stylex.create({
  handle: { display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  idle: {
    backgroundColor: {
      default: 'var(--color-gray-100)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-200)' },
      ':active': 'var(--color-gray-300)',
    },
  },
  dragging: { backgroundColor: 'var(--color-gray-300)' },
  horizontal: {
    height: '0.375rem',
    borderBlockWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    cursor: 'row-resize',
  },
  vertical: {
    width: '0.375rem',
    borderInlineWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    cursor: 'col-resize',
  },
  grip: { backgroundColor: 'var(--color-gray-400)', borderRadius: '9999px' },
  horizontalGrip: { width: '2rem', height: '0.125rem' },
  verticalGrip: { height: '2rem', width: '0.125rem' },
})

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical'
  isDragging?: boolean
  onMouseDown: (e: React.MouseEvent) => void
}

export function ResizeHandle({ direction, isDragging, onMouseDown }: ResizeHandleProps) {
  const isHorizontal = direction === 'horizontal'

  return (
    <div
      onMouseDown={onMouseDown}
      className={cn(styles.handle, styles.idle, isDragging && styles.dragging, isHorizontal ? styles.horizontal : styles.vertical)}
    >
      <div
        className={cn(styles.grip, isHorizontal ? styles.horizontalGrip : styles.verticalGrip)}
      />
    </div>
  )
}
