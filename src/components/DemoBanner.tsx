import * as stylex from '@stylexjs/stylex'
import { FlaskConical, ArrowRight } from 'lucide-react'

const styles = stylex.create({
  centered: {
    display: 'flex',
    height: '2.5rem',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    backgroundColor: '#2f63f0',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-white)',
  },
  a: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    textDecorationLine: 'underline',
    textUnderlineOffset: '2px',
    opacity: { default: null, '@media (hover: hover)': { default: null, ':hover': 0.9 } },
  },
})

export function DemoBanner() {
  return (
    <div {...stylex.props(styles.centered)}>
      <FlaskConical size={14} />
      <span>Demo Mode - </span>
      <a
        href="https://www.pgconsole.com/docs/getting-started/quickstart"
        target="_blank"
        rel="noopener noreferrer"
        {...stylex.props(styles.a)}
      >
        Specify --config to connect to your database
        <ArrowRight size={14} />
      </a>
    </div>
  )
}
