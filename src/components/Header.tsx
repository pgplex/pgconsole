import type { ReactNode } from 'react';
import { ConnectionSwitcher } from './ConnectionSwitcher';
import { useConnections } from '@/hooks/useQuery';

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
      className={`h-12 flex items-center px-3 justify-between ${tint ? '' : 'bg-gray-100 border-b border-gray-300'}`}
      style={tintStyle}
    >
      <ConnectionSwitcher selectedConnectionId={selectedConnectionId} database={database} />

      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </header>
  );
}
