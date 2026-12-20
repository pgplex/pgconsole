import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CircleHelp } from 'lucide-react'
import { useConnections } from '@/hooks/useQuery'
import type { BrandingConfig } from '@/hooks/useSetting'
import { buildEditorSearchParams } from '@/lib/url'
import logoFull from '@/assets/logo-light-full.svg'
import logoIcon from '@/assets/logo-light-icon.svg'
import { ConnectionSwitcher } from './ConnectionSwitcher'
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip'
import styles from './Header.module.css'

interface HeaderProps {
  selectedConnectionId: string
  database?: string
  branding?: BrandingConfig
  children?: ReactNode
}

export default function Header({ selectedConnectionId, database, branding, children }: HeaderProps) {
  const { data: connections } = useConnections()
  const tint = connections?.find(c => c.id === selectedConnectionId)?.color
  const location = useLocation()
  const search = selectedConnectionId ? `?${buildEditorSearchParams({ connectionId: selectedConnectionId, database })}` : ''
  const editor = location.pathname === '/' ? location.search : search
  const brand = (
    <picture>
      {!branding?.logo && <source media="(max-width: 480px)" srcSet={logoIcon} />}
      <img src={branding?.logo || logoFull} alt={branding?.logo ? 'Logo' : 'pgconsole'} />
    </picture>
  )

  return (
    <header
      className={styles.header}
      style={tint ? {
        backgroundColor: `color-mix(in srgb, ${tint} 10%, var(--background))`,
        borderBottom: `2px solid ${tint}`,
      } : undefined}
    >
      {branding?.logo
        ? <a className={styles.brand} href={branding.logo_link || '/'}>{brand}</a>
        : <Link className={styles.brand} to={`/${editor}`}>{brand}</Link>}
      <nav className={styles.nav} aria-label="Main navigation">
        <NavLink to={`/${editor}`}>SQL editor</NavLink>
        <NavLink to={`/audit-log${search}`}>Audit log</NavLink>
      </nav>
      <div className={styles.connection}>
        <ConnectionSwitcher selectedConnectionId={selectedConnectionId} database={database} />
      </div>
      <div className={styles.actions}>
        <Tooltip>
          <TooltipTrigger render={
            <a href="https://www.pgconsole.com/docs" target="_blank" rel="noopener noreferrer" aria-label="Documentation" className={styles.docs}>
              <CircleHelp size={19} />
            </a>
          } />
          <TooltipContent side="bottom">
            Documentation · v{__APP_VERSION__} · Git commit {__GIT_COMMIT__}
          </TooltipContent>
        </Tooltip>
        {children}
      </div>
    </header>
  )
}
