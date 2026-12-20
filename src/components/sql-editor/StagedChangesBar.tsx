import * as stylex from '@stylexjs/stylex'
import { X, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'

const styles = stylex.create({
  row: {
    position: 'absolute',
    top: '0.5rem',
    left: '50%',
    translate: '-50% 0',
    zIndex: 20,
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    paddingInline: '0.75rem',
    paddingBlock: '0.375rem',
    backgroundColor: 'color-mix(in oklab, var(--color-gray-900) 90%, transparent)',
    color: 'var(--color-white)',
    borderRadius: 'var(--radius-popup)',
    boxShadow: 'var(--shadow-popup)',
    animation: 'slideIn 200ms ease',
  },
  clearAllStagedChangesButton: {
    color: {
      default: 'var(--color-gray-300)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-white)' },
    },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-700)' },
    },
  },
  button: {
    color: {
      default: 'var(--color-gray-300)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-white)' },
    },
    gap: '0.375rem',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-700)' },
    },
  },
  countText: {
    marginLeft: '0.25rem',
    paddingInline: '0.375rem',
    paddingBlock: '0.125rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    backgroundColor: 'var(--action)',
    color: 'var(--action-foreground)',
    borderRadius: 'var(--radius-sm)',
  },
})

interface StagedChangesBarProps {
  count: number
  onClear: () => void
  onPreview: () => void
}

export function StagedChangesBar({ count, onClear, onPreview }: StagedChangesBarProps) {
  if (count === 0) return null

  return (
    <div {...stylex.props(styles.row)}>
      <Button
        variant="ghost"
        size="xs"
        onClick={onClear}
        xstyle={styles.clearAllStagedChangesButton}
        title="Clear all staged changes"
      >
        <X />
      </Button>
      <Button
        variant="ghost"
        size="xs"
        onClick={onPreview}
        xstyle={styles.button}
      >
        <Eye />
        <span>Preview Changes</span>
        <span {...stylex.props(styles.countText)}>
          {count}
        </span>
      </Button>
    </div>
  )
}
