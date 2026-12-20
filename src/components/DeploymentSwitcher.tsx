import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './DeploymentSwitcher.module.css'
import { Check, ChevronDown } from 'lucide-react'
import type { Deployment } from '@/lib/auth-client'
import { Button } from './ui/button'
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from './ui/menu'

const styles = stylex.create({
  deploymentDot: {
    width: '0.5rem',
    height: '0.5rem',
    flexShrink: 0,
    borderRadius: '9999px',
    backgroundColor: 'var(--color-gray-400)',
    boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--color-black) 10%, transparent)',
  },
  trigger: {
    maxWidth: 'min(42vw, 14rem)',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    paddingInline: { default: '0.625rem', '@media (width < 40rem)': '0.375rem' },
  },
  truncated: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  icon14: { width: '0.875rem', height: '0.875rem' },
  menuPopup: { width: '19rem', maxWidth: 'var(--available-width)' },
  menuItem: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    rowGap: '0.125rem',
    paddingBlock: '0.5rem',
    overflowWrap: 'anywhere',
  },
  nameText: { fontWeight: 500 },
  urlText: {
    gridColumn: '2 / -1',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
})

function DeploymentDot({ color }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className={stylex.props(styles.deploymentDot).className}
      style={{ backgroundColor: color }}
    />
  )
}

export function DeploymentSwitcher({ deployments }: { deployments: Deployment[] }) {
  // A proxy alias may not be listed. Never infer a deployment from list order.
  const current = deployments.find(d => d.url === window.location.origin)
  const name = current?.name ?? window.location.host

  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost" size="sm" xstyle={styles.trigger} />}
        aria-label={`Switch deployment, current deployment ${name}`}
        title={name}
      >
        <DeploymentDot color={current?.color} />
        <span {...stylex.props(styles.truncated)}>{name}</span>
        <ChevronDown {...stylex.props(styles.icon14)} />
      </MenuTrigger>
      <MenuPopup align="end" xstyle={styles.menuPopup}>
        <MenuGroup>
          <MenuGroupLabel>Switch deployment</MenuGroupLabel>
          {deployments.map(deployment => {
            const selected = deployment === current
            return (
              <MenuItem
                key={deployment.url}
                label={deployment.name}
                disabled={selected}
                aria-current={selected || undefined}
                xstyle={[styles.menuItem, selectors.menuItem]}
                render={selected ? undefined : (
                  <a href={deployment.url} target="_blank" rel="noopener noreferrer" />
                )}
              >
                <DeploymentDot color={deployment.color} />
                <span {...stylex.props(styles.nameText)}>{deployment.name}</span>
                {selected && <Check />}
                <span {...stylex.props(styles.urlText)}>{deployment.url}</span>
                {!selected && <span {...stylex.props(shared.visuallyHidden)}> (opens in a new tab)</span>}
              </MenuItem>
            )
          })}
        </MenuGroup>
      </MenuPopup>
    </Menu>
  )
}
