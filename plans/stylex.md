# Migrate the pgconsole client to StyleX

## Goal

Replace Tailwind in the Vite client without redesigning the console. Keep the
current spacing, typography, colors, square corners, responsive layouts and
keyboard and pointer interactions. The server, demo worker and documentation
site have independent concerns and stay outside this change.

The starting point is about 1,500 className references in 100 source files.
The shared controls wrap Base UI and use class variants and tailwind-merge.
The editor also uses inline dimensions for virtual rows and resizable panes,
and CodeMirror creates its own DOM. Simply changing the build plugin would
silently remove styles from all of these paths.

## Decisions

- Use [StyleX's Vite integration](https://stylexjs.com/docs/learn/installation/vite/)
  before React. Compile styles during development, tests that import UI modules,
  and production builds. Keep a CSS entry imported by main.tsx so Vite can ship
  the extracted rules with the client.
- Define static styles with stylex.create near the components that own them.
  Use named styles for sizes, variants and conditional states. Compose defaults,
  variants, then caller overrides with stylex.props. Pass StyleX objects through
  reusable controls when properties can overlap. Preserve className for external
  classes and Base UI render targets. Do not parse utility strings at runtime.
- Keep the existing :root and .dark CSS variables as the theme contract. Both
  React and editor plugins read them, and portalled controls need to inherit
  them. Preserve the palette, breakpoints and reset rules that were previously
  supplied by Tailwind. Keep genuinely dynamic geometry and user-provided
  colors in the existing inline styles.
- Use StyleX pseudo-classes and media queries for local state and responsive
  layout. Keep CSS for structural selectors, including nested icons, sibling
  and parent relationships, and Base UI slot and transition attributes. Scope
  those rules to the owning control. Replace selectors that inspect fragments
  of utility class names with explicit hooks or low-specificity defaults.
- Retain global rules for document defaults, shared animations, CodeMirror and
  PostgreSQL syntax tokens. Replace @apply with CSS declarations. Remove the
  Tailwind scanner, theme directives, class merger and obsolete scaffolding
  configuration once all consumers have moved.

## Sequence and risks

1. Capture the existing build and representative layouts. Wire the compiler,
   theme, reset and global styles.
2. Move the shared primitives and their variants. Check caller overrides, SVG
   sizing, focus rings, disabled states, form validation, and popup positioning.
3. Move the shell, audit log, editor and schema views. Check responsive panels,
   truncation, hover actions and row selection. Preserve imperative editor
   classes and Markdown language identifiers.
4. Remove the old dependencies and check for leftover utility strings. Ship the
   change together so a client cannot run with only half its styles available.

The main risks are cascade changes where callers previously overrode defaults,
missing rules for transient Base UI states, and dev and production emitting
different CSS. Compare representative controls and screens at desktop and
mobile widths in a browser. Check light and dark variables, keyboard focus,
and a popup opening and closing. Run TypeScript, lint, tests and the production
build. Inspect the output for extracted styles and verify the app renders with
the production CSS. Rollback is to revert the client migration and lockfile
together. There is no persistent data migration.

## Implementation notes

The HTML entry declares the reset and base layers before StyleX loads. This
matters during development when Vite adds the StyleX stylesheet before the
React entry runs. Use the base layer for default icon sizes so a caller can
supply its own. Unlayered CSS modules handle structural selectors and Base UI
attributes that must take priority over defaults.

Use `<div {...stylex.props(styles.container)} />` on an element and
`<Button xstyle={styles.action} />` on a control that accepts overrides.
`src/lib/utils.ts` composes static styles, CSS module names and Base UI
className callbacks. Use the full result of stylex.props for dynamic styles
that include inline properties. Shared declarations live in
`src/components/ui/shared-styles.ts`. Keep styles used in one component local.

A conditional property replaces the entire earlier property during composition.
When overriding a value at only one breakpoint, include the base value in
`default` if the other breakpoints still need it. The dialog viewport grid is
an example. Run `pnpm exec vitest run tests/stylex.test.tsx` for composition
and rendering checks, then check layout in both Vite and the production build.
