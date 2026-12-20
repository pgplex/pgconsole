import * as stylex from '@stylexjs/stylex'
import { ArrowRight } from 'lucide-react'

const styles = stylex.create({
  textA: {
    display: 'flex',
    height: '2.5rem',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.375rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-white)',
    opacity: { default: null, '@media (hover: hover)': { default: null, ':hover': 0.9 } },
  },
  textBlock: {
    display: 'flex',
    height: '2.5rem',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-white)',
  },
})

interface BannerProps {
  text: string
  link?: string
  color?: string
}

const DEFAULT_COLOR = 'var(--color-gray-700)'

export function Banner({ text, link, color = DEFAULT_COLOR }: BannerProps) {
  const style = { backgroundColor: color }

  if (link) {
    return (
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className={stylex.props(styles.textA).className}
        style={style}
      >
        {text}
        <ArrowRight size={14} />
      </a>
    )
  }

  return (
    <div
      className={stylex.props(styles.textBlock).className}
      style={style}
    >
      {text}
    </div>
  )
}
