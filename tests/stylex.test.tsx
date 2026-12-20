import * as stylex from '@stylexjs/stylex'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const styles = stylex.create({
  short: { height: '1rem' },
  tall: { height: '3rem' },
  wide: { width: '100%' },
})

describe('StyleX composition', () => {
  it('resolves nested styles in order without dropping external selectors', () => {
    const classes = cn([styles.short, 'control'], false, [styles.wide, styles.tall])
    expect(classes.split(' ').sort()).toEqual([
      'control',
      stylex.props(styles.tall).className,
      stylex.props(styles.wide).className,
    ].sort())
  })

  it('passes Base UI state to a className callback', () => {
    const classes = cn(styles.wide, (state: { open: boolean }) => state.open ? 'open' : undefined)
    if (typeof classes !== 'function') throw new Error('Expected a state callback')
    expect(classes({ open: false })).toBe(stylex.props(styles.wide).className)
    expect(classes({ open: true })).toBe(cn(styles.wide) + ' open')
  })

  it('lets the caller override a button size while retaining variant and external classes', () => {
    const markup = renderToStaticMarkup(
      <Button size="sm" variant="outline" xstyle={styles.tall} className="custom">Run</Button>,
    )
    const expected = cn(buttonVariants({ size: 'sm', variant: 'outline' }), styles.tall, 'custom')
    expect(markup).toContain(`class="${expected}"`)
    expect(markup).toContain('type="button"')
    expect(markup).not.toContain('xstyle=')
    expect(cn(buttonVariants())).toBe(cn(buttonVariants({ size: 'default', variant: 'default' })))
  })
})
