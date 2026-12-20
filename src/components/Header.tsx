import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Deployment } from '@/lib/auth-client'
import { useConnections } from '@/hooks/useQuery'
import type { BrandingConfig } from '@/hooks/useSetting'
import logoFull from '@/assets/logo-light-full.svg'
import logoIcon from '@/assets/logo-light-icon.svg'
import { ConnectionSwitcher } from './ConnectionSwitcher'
import { DeploymentSwitcher } from './DeploymentSwitcher'
import styles from './Header.module.css'

interface HeaderProps {
  editorUrl: string
  selectedConnectionId: string
  database?: string
  branding?: BrandingConfig
  deployments?: Deployment[]
  children?: ReactNode
}

export default function Header({ editorUrl, selectedConnectionId, database, branding, deployments, children }: HeaderProps) {
  const { data: connections } = useConnections()
  const tint = connections?.find(c => c.id === selectedConnectionId)?.color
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
        : <Link className={styles.brand} to={editorUrl}>{brand}</Link>}
      {children && <div className={styles.actions}>{children}</div>}
      <div className={styles.connection}>
        <ConnectionSwitcher selectedConnectionId={selectedConnectionId} database={database} />
        {!!deployments?.length && <DeploymentSwitcher deployments={deployments} />}
      </div>
    </header>
  )
}
