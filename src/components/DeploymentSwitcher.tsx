import { Check, ChevronDown } from 'lucide-react'
import type { Deployment } from '@/lib/auth-client'
import { Button } from './ui/button'
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from './ui/menu'

function DeploymentDot({ color }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="size-2 shrink-0 rounded-full bg-gray-400 ring-1 ring-inset ring-black/10"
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
        render={<Button variant="ghost" size="sm" className="max-w-[min(42vw,14rem)] text-sm max-sm:px-1.5" />}
        aria-label={`Switch deployment, current deployment ${name}`}
        title={name}
      >
        <DeploymentDot color={current?.color} />
        <span className="truncate">{name}</span>
        <ChevronDown className="size-3.5" />
      </MenuTrigger>
      <MenuPopup align="end" className="w-56 max-w-(--available-width)">
        <MenuGroup>
          <MenuGroupLabel>Switch deployment</MenuGroupLabel>
          {deployments.map(deployment => {
            const selected = deployment === current
            return (
              <MenuItem
                key={deployment.url}
                label={deployment.name}
                title={deployment.url}
                disabled={selected}
                aria-current={selected || undefined}
                className="min-h-8 data-disabled:opacity-100"
                render={selected ? undefined : (
                  <a href={deployment.url} target="_blank" rel="noopener noreferrer" />
                )}
              >
                <DeploymentDot color={deployment.color} />
                <span className="flex-1 wrap-anywhere">{deployment.name}</span>
                {selected ? <Check /> : <span className="sr-only"> (opens in a new tab)</span>}
              </MenuItem>
            )
          })}
        </MenuGroup>
      </MenuPopup>
    </Menu>
  )
}
