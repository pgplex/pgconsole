import * as stylex from '@stylexjs/stylex'
import type { FunctionArgument } from '@/lib/sql/parse-function-args'

const styles = stylex.create({
  noArgumentsText: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  column: { display: 'flex', flexDirection: 'column', gap: '0.125rem' },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
  },
  text: { fontWeight: 500, color: 'var(--color-gray-700)' },
  typeText: {
    paddingInline: '0.375rem',
    paddingBlock: '0.125rem',
    backgroundColor: 'var(--color-gray-100)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--color-gray-600)',
  },
  text2: { color: 'var(--color-gray-400)' },
})

interface FunctionArgumentListProps {
  arguments: FunctionArgument[]
}

export function FunctionArgumentList({ arguments: args }: FunctionArgumentListProps) {
  if (args.length === 0) {
    return <span {...stylex.props(styles.noArgumentsText)}>No arguments</span>
  }

  return (
    <div {...stylex.props(styles.column)}>
      {args.map((arg, index) => (
        <div
          key={arg.name || `arg_${index}`}
          {...stylex.props(styles.row)}
        >
          <span {...stylex.props(styles.text)}>
            {arg.name || `$${index + 1}`}
          </span>
          <span {...stylex.props(styles.typeText)}>{arg.type}</span>
          {arg.mode && <span {...stylex.props(styles.text2)}>({arg.mode})</span>}
          {arg.defaultValue && (
            <span {...stylex.props(styles.text2)}>= {arg.defaultValue}</span>
          )}
        </div>
      ))}
    </div>
  )
}
