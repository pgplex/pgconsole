import type { Style } from './utils'

type Variants = Record<string, Record<string, Style>>
type Selection<V extends Variants> = { [K in keyof V]?: keyof V[K] | null }
export type VariantProps<T extends (...args: never[]) => unknown> = NonNullable<Parameters<T>[0]>

// Resolve classes at the DOM boundary so callers can override the variant styles.
export function styleVariants<V extends Variants>(
  base: Style,
  { variants, defaultVariants }: { variants: V, defaultVariants: Required<Selection<V>> },
) {
  const keys = Object.keys(variants)
  return (props: Selection<V> = {}): Style => [
    base,
    ...keys.map(key => {
      const value = props[key] === undefined ? defaultVariants[key] : props[key]
      return value == null ? null : variants[key][String(value)]
    }),
  ]
}
