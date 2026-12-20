import * as stylex from '@stylexjs/stylex'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react';
import { ConnectionSwitcher } from './ConnectionSwitcher';
import { useConnections } from '@/hooks/useQuery';

const styles = stylex.create({
  header: {
    height: '3rem',
    display: 'flex',
    alignItems: 'center',
    paddingInline: '0.75rem',
    justifyContent: 'space-between',
  },
  untinted: {
    backgroundColor: 'var(--color-gray-100)',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-300)',
  },
  childrenBlock: { display: 'flex', flexShrink: 0, alignItems: 'center', gap: '0.375rem' },
})

interface HeaderProps {
  selectedConnectionId: string
  database?: string
  children?: ReactNode
}

// ~10% opacity (hex alpha) for a subtle tint wash that keeps dark text legible.
const TINT_ALPHA = '1A';

// Normalize a hex color to 6 digits without the leading #, so the caller can append an alpha suffix.
function expandHex(hex: string): string {
  const h = hex.replace('#', '');
  return h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
}

export default function Header({ selectedConnectionId, database, children }: HeaderProps) {
  const { data: connections } = useConnections();

  // Per-connection environment tint: subtle background wash + full-strength bottom border,
  // so dark header text stays legible for any user-chosen hue.
  const tint = connections?.find((c) => c.id === selectedConnectionId)?.color;
  const tintStyle = tint
    ? { backgroundColor: `#${expandHex(tint)}${TINT_ALPHA}`, borderBottom: `2px solid ${tint}` }
    : undefined;

  return (
    <header
      className={cn(styles.header, tint ? undefined : styles.untinted)}
      style={tintStyle}
    >
      <ConnectionSwitcher selectedConnectionId={selectedConnectionId} database={database} />

      <div {...stylex.props(styles.childrenBlock)}>{children}</div>
    </header>
  );
}
