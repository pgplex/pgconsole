import * as stylex from '@stylexjs/stylex'
import selectors from './ConnectionSwitcher.module.css'
import { useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ChevronDown, Database, AlertCircle, Loader2, Activity } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipPopup } from './ui/tooltip'
import { Menu, MenuTrigger, MenuPopup, MenuItem, MenuSeparator } from './ui/menu'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { useConnections, useConnectionHealth } from '../hooks/useQuery'
import { connectionClient } from '../lib/connect-client'
import { useSession } from '../lib/auth-client'

const styles = stylex.create({
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--muted-foreground)',
  },
  text: {
    display: { default: 'none', '@media (width >= 48rem)': 'inline' },
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
  },
  iAMPermissionsA: {
    color: 'var(--color-blue-500)',
    textDecorationLine: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'underline' },
    },
  },
  button: {
    maxWidth: '100%',
    minWidth: '0',
    flexShrink: 1,
    gap: '0.5rem',
  },
  column: {
    flexShrink: 1,
    display: 'flex',
    minWidth: '0',
    flexDirection: 'column',
    alignItems: 'flex-start',
    textAlign: 'left',
    gap: '0.125rem',
  },
  row2: {
    display: 'flex',
    maxHeight: '1.25rem',
    maxWidth: '100%',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.375rem',
    overflow: 'hidden',
  },
  row3: { display: 'flex', minWidth: '0', alignItems: 'center', gap: '0.375rem' },
  nameText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 600,
  },
  alertCircle: { flexShrink: 0, color: 'var(--color-red-500)' },
  small: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  errorBlock: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-400)',
    marginTop: '0.25rem',
  },
  status: { display: 'flex', gap: '0.25rem', flexShrink: 0 },
  usernameText: {
    fontFamily: 'var(--font-mono)',
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  fixedSize: { flexShrink: 0 },
  column2: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  row4: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  medium: { fontWeight: 500 },
  labels: { display: 'flex', gap: '0.25rem', flexWrap: 'wrap' },
  muted: { color: 'var(--muted-foreground)' },
  spinning: { animation: 'spin 1s linear infinite' },
  selectedItem: { backgroundColor: 'var(--color-gray-100)' },
  menu: { maxWidth: 'min(32rem, var(--available-width))' },
  column3: { minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'normal', display: 'flex', flexDirection: 'column', gap: '0.25rem', flex: '1 1 0%' },
  row5: { flexWrap: 'wrap', display: 'flex', alignItems: 'center', gap: '0.375rem' },
  nameText2: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', fontWeight: 500 },
  indicator: { marginLeft: 'auto', paddingLeft: '0.5rem', flexShrink: 0 },
  loader2: { animation: 'spin 1s linear infinite', color: 'var(--muted-foreground)' },
  aligned: { display: 'flex', alignItems: 'center' },
  errorText: { color: 'var(--color-red-500)' },
  tooltipPopup: { zIndex: 100 },
  caption: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  latencyMsText: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--color-green-600)' },
  usernameText2: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
})

const PERMISSION_VARIANTS: Record<string, 'default' | 'warning' | 'info' | 'muted' | 'success' | 'secondary' | 'outline'> = {
  admin: 'default',
  ddl: 'warning',
  write: 'info',
  read: 'success',
  explain: 'muted',
  execute: 'secondary',
  export: 'outline',
}

// Low to high privilege order
const PERMISSION_ORDER: string[] = ['explain', 'read', 'execute', 'export', 'write', 'ddl', 'admin']

function sortPermissions(permissions: string[]): string[] {
  return [...permissions].sort((a, b) => PERMISSION_ORDER.indexOf(a) - PERMISSION_ORDER.indexOf(b))
}

interface ConnectionSwitcherProps {
  selectedConnectionId: string
  database?: string
}

export function ConnectionSwitcher({ selectedConnectionId, database }: ConnectionSwitcherProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { data: connections, isLoading } = useConnections()
  const { authEnabled } = useSession()

  // Test current connection health
  const { data: healthCheck } = useConnectionHealth(selectedConnectionId, !!selectedConnectionId)
  const isConnectionDown = healthCheck && !healthCheck.success

  const [pingResults, setPingResults] = useState<Record<string, { loading: boolean; latencyMs?: number; error?: string }>>({})
  const isPinging = Object.values(pingResults).some((r) => r.loading)

  const handlePing = useCallback(() => {
    if (!connections || isPinging) return
    const initial: Record<string, { loading: boolean }> = {}
    for (const conn of connections) {
      initial[conn.id] = { loading: true }
    }
    setPingResults(initial)

    for (const conn of connections) {
      connectionClient.testConnection({ id: conn.id }).then(
        (response) => {
          setPingResults((prev) => ({
            ...prev,
            [conn.id]: {
              loading: false,
              latencyMs: response.success ? response.latencyMs : undefined,
              error: response.error || undefined,
            },
          }))
        },
        (err) => {
          setPingResults((prev) => ({
            ...prev,
            [conn.id]: { loading: false, error: err instanceof Error ? err.message : 'Unknown error' },
          }))
        },
      )
    }
  }, [connections, isPinging])

  const currentConnection = connections?.find((c) => c.id === selectedConnectionId)

  if (isLoading) {
    return (
      <div {...stylex.props(styles.row)}>
        <Database size={14} />
        <span>Loading...</span>
      </div>
    )
  }

  if (!connections || connections.length === 0) {
    return (
      <div {...stylex.props(styles.row)}>
        <Database size={14} />
        <span>No connections</span>
        <span {...stylex.props(styles.text)}>
          (Check{' '}
          <a
            href="https://www.pgconsole.com/docs/features/database-access-control#permission-levels"
            target="_blank"
            rel="noopener noreferrer"
            {...stylex.props(styles.iAMPermissionsA)}
          >
            IAM permissions
          </a>
          )
        </span>
      </div>
    )
  }

  return (
    <Menu>
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  xstyle={[styles.button, selectors.button]}
                />
              }
            />
          }
        >
          <Database size={16} aria-hidden="true" />
          {currentConnection ? (
            <div {...stylex.props(styles.column)}>
              {/* Keep only complete badge groups that fit on the first line. */}
              <div {...stylex.props(styles.row2)}>
                <div {...stylex.props(styles.row3)}>
                  <span {...stylex.props(styles.nameText)}>{currentConnection.name}</span>
                  {isConnectionDown && (
                    <Tooltip>
                      <TooltipTrigger render={<AlertCircle {...stylex.props(styles.alertCircle)} size={14} />} />
                      <TooltipPopup>
                        <div {...stylex.props(styles.small)}>
                          Connection unavailable
                          {healthCheck?.error && (
                            <div {...stylex.props(styles.errorBlock)}>{healthCheck.error}</div>
                          )}
                        </div>
                      </TooltipPopup>
                    </Tooltip>
                  )}
                </div>
                {currentConnection.labels && currentConnection.labels.length > 0 && (
                  <div {...stylex.props(styles.status)}>
                    {currentConnection.labels.map((label) => (
                      <Badge
                        key={label.id}
                        size="sm"
                        variant="outline"
                        style={{ borderColor: label.color, color: label.color }}
                      >
                        {label.name}
                      </Badge>
                    ))}
                  </div>
                )}
                {authEnabled && currentConnection.permissions.length > 0 && (
                  <div {...stylex.props(styles.status)}>
                    {sortPermissions(currentConnection.permissions).map((perm) => (
                      <Badge key={perm} size="sm" variant={PERMISSION_VARIANTS[perm] ?? 'muted'}>
                        {perm}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <span {...stylex.props(styles.usernameText)}>
                {currentConnection.username}@{currentConnection.host}:{currentConnection.port}/{database ?? currentConnection.database}
              </span>
            </div>
          ) : (
            'Select connection'
          )}
          <ChevronDown size={14} {...stylex.props(styles.fixedSize)} />
        </TooltipTrigger>
        {currentConnection && (
          <TooltipPopup side="bottom">
            <div {...stylex.props(styles.column2)}>
              <div {...stylex.props(styles.row4)}>
                <span {...stylex.props(styles.medium)}>{currentConnection.name}</span>
                {currentConnection.labels && currentConnection.labels.length > 0 && (
                  <div {...stylex.props(styles.labels)}>
                    {currentConnection.labels.map((label) => (
                      <Badge
                        key={label.id}
                        size="sm"
                        variant="outline"
                        style={{ borderColor: label.color, color: label.color }}
                      >
                        {label.name}
                      </Badge>
                    ))}
                  </div>
                )}
                {authEnabled && currentConnection.permissions.length > 0 && (
                  <div {...stylex.props(styles.labels)}>
                    {sortPermissions(currentConnection.permissions).map((perm) => (
                      <Badge key={perm} size="sm" variant={PERMISSION_VARIANTS[perm] ?? 'muted'}>
                        {perm}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <span {...stylex.props(styles.muted)}>
                {currentConnection.username}@{currentConnection.host}:{currentConnection.port}/{database ?? currentConnection.database}
              </span>
            </div>
          </TooltipPopup>
        )}
      </Tooltip>
      <MenuPopup align="end" xstyle={styles.menu}>
        <MenuItem closeOnClick={false} onClick={handlePing} disabled={isPinging}>
          {isPinging ? <Loader2 size={14} {...stylex.props(styles.spinning)} /> : <Activity size={14} />}
          <span>Ping</span>
        </MenuItem>
        <MenuSeparator />
        {connections.map((conn) => {
          const ping = pingResults[conn.id]
          return (
            <MenuItem
              key={conn.id}
              onClick={() => navigate(`${pathname}?connectionId=${encodeURIComponent(conn.id)}`)}
              xstyle={selectedConnectionId === conn.id ? styles.selectedItem : undefined}
            >
              <div {...stylex.props(styles.column3)}>
                <div {...stylex.props(styles.row5)}>
                  <span {...stylex.props(styles.nameText2)}>{conn.name}</span>
                  {conn.labels && conn.labels.length > 0 && (
                    <div {...stylex.props(styles.labels)}>
                      {conn.labels.map((label) => (
                        <Badge
                          key={label.id}
                          size="sm"
                          variant="outline"
                          style={{ borderColor: label.color, color: label.color }}
                        >
                          {label.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {authEnabled && conn.permissions.length > 0 && (
                    <div {...stylex.props(styles.labels)}>
                      {sortPermissions(conn.permissions).map((perm) => (
                        <Badge key={perm} size="sm" variant={PERMISSION_VARIANTS[perm] ?? 'muted'}>
                          {perm}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {ping && (
                    <span {...stylex.props(styles.indicator)}>
                      {ping.loading ? (
                        <Loader2 size={14} {...stylex.props(styles.loader2)} />
                      ) : ping.error ? (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span {...stylex.props(styles.aligned)}>
                                <AlertCircle size={14} {...stylex.props(styles.errorText)} />
                              </span>
                            }
                          />
                          <TooltipPopup side="right" xstyle={styles.tooltipPopup}>
                            <span {...stylex.props(styles.caption)}>{ping.error}</span>
                          </TooltipPopup>
                        </Tooltip>
                      ) : (
                        <span {...stylex.props(styles.latencyMsText)}>{ping.latencyMs}ms</span>
                      )}
                    </span>
                  )}
                </div>
                <span {...stylex.props(styles.usernameText2)}>
                  {conn.username}@{conn.host}:{conn.port}/{conn.database}
                </span>
              </div>
            </MenuItem>
          )
        })}
      </MenuPopup>
    </Menu>
  )
}
