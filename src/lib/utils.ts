import * as stylex from '@stylexjs/stylex'

// Static styles can cross component boundaries alongside CSS module selectors.
// Dynamic StyleX styles need the full stylex.props result, including inline styles.
export type Style = stylex.StyleXArray<stylex.CompiledStyles | string | false | null | undefined>
export type StyleProps = { xstyle?: Style }

type ClassName<State> = (state: State) => string | undefined

// Resolve Base UI's state-dependent className only when the primitive has its state.
export function cn(...inputs: Style[]): string
export function cn<State>(...inputs: [...Style[], string | ClassName<State> | undefined]): string | ClassName<State>
export function cn<State>(...inputs: (Style | ClassName<State>)[]): string | ClassName<State> {
  const classes: string[] = []
  const styles: stylex.CompiledStyles[] = []
  let resolve: ClassName<State> | undefined

  function collect(input: Style | ClassName<State>) {
    if (!input) return
    if (typeof input === 'function') resolve = input
    else if (typeof input === 'string') classes.push(input)
    else if (Array.isArray(input)) input.forEach(collect)
    else styles.push(input as stylex.CompiledStyles)
  }

  inputs.forEach(collect)
  const { className } = stylex.props(styles)
  if (className) classes.push(className)
  const base = classes.join(' ')
  const callback = resolve
  if (!callback) return base
  return state => [base, callback(state)].filter(Boolean).join(' ')
}
