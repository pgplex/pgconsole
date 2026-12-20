import * as stylex from '@stylexjs/stylex'
import { ArrowUpRight, FlaskConical } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip'

const styles = stylex.create({
  link: {
    display: 'inline-flex',
    height: '2rem',
    alignItems: 'center',
    gap: '0.375rem',
    paddingInline: '0.625rem',
    borderRadius: 'var(--radius)',
    whiteSpace: 'nowrap',
    backgroundColor: { default: 'var(--secondary)', ':hover': 'var(--color-blue-100)' },
    fontSize: 'var(--text-caption)',
    fontWeight: 600,
    color: 'var(--primary)',
  },
})

export function DemoBanner() {
  return (
    <Tooltip>
      <TooltipTrigger render={
        <a
          href="https://www.pgconsole.com/docs/getting-started/quickstart"
          target="_blank"
          rel="noopener noreferrer"
          {...stylex.props(styles.link)}
        >
          <FlaskConical size={14} />
          Demo mode
          <ArrowUpRight size={14} />
        </a>
      } />
      <TooltipContent side="bottom">Specify --config to connect to your database</TooltipContent>
    </Tooltip>
  )
}
