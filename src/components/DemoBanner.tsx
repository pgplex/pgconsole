import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import { ArrowRight, FlaskConical } from 'lucide-react'

const styles = stylex.create({
  banner: {
    display: 'flex',
    flexShrink: 0,
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.25rem 0.75rem',
    padding: '0.5rem 0.75rem',
    backgroundColor: 'var(--secondary)',
    color: 'var(--secondary-foreground)',
    borderBottomWidth: '1px',
    fontSize: { default: '0.875rem', '@media (width < 30rem)': 'var(--text-caption)' },
    lineHeight: '1.25rem',
  },
  label: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    outlineColor: 'currentColor',
  },
  config: { display: { default: 'inline', '@media (width < 30rem)': 'none' } },
})

export function DemoBanner() {
  return (
    <div {...stylex.props(styles.banner)}>
      <span {...stylex.props(styles.label)}>
        <FlaskConical size={15} />
        Demo mode
      </span>
      <a
        href="https://www.pgconsole.com/docs/getting-started/quickstart"
        target="_blank"
        rel="noopener noreferrer"
        {...stylex.props(styles.link, shared.inlineLink)}
      >
        <span>Connect your database<span {...stylex.props(styles.config)}> using <code>--config</code></span></span>
        <ArrowRight size={14} />
      </a>
    </div>
  )
}
