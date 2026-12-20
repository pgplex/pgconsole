import * as stylex from '@stylexjs/stylex'
import selectors from './search-input.module.css'
import { Search, X } from 'lucide-react'
import { Input } from './input'
import { Button } from './button'
import type { InputProps } from './input'

const styles = stylex.create({
  relative: { position: 'relative' },
  search: {
    pointerEvents: 'none',
    position: 'absolute',
    left: '0.625rem',
    top: '50%',
    zIndex: 10,
    translate: '0 -50%',
    width: '1rem',
    height: '1rem',
    color: 'var(--muted-foreground)',
  },
  button: { position: 'absolute', right: '0.25rem', top: '50%', zIndex: 10, translate: '0 -50%' },
  icon12: { width: '0.75rem', height: '0.75rem' },
})

interface SearchInputProps extends Omit<InputProps, 'type'> {
  onClear?: () => void
}

export function SearchInput({
  value,
  onClear,
  className,
  ...props
}: SearchInputProps) {
  const hasValue = value !== undefined && value !== null && String(value).length > 0

  return (
    <div {...stylex.props(styles.relative)}>
      <Search {...stylex.props(styles.search)} />
      <Input
        type="text"
        value={value}
        xstyle={[selectors.input, hasValue && selectors.inputHasValue]}
        className={className}
        {...props}
      />
      {hasValue && onClear && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Clear search"
          xstyle={styles.button}
          onClick={onClear}
        >
          <X {...stylex.props(styles.icon12)} />
        </Button>
      )}
    </div>
  )
}
