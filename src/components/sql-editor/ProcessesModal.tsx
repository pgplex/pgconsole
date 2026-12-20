import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState, useCallback, useEffect } from 'react'
import { RefreshCw, X, XCircle } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { toastManager } from '@/components/ui/toast'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { useActiveProcesses, useTerminateProcess } from '@/hooks/useQuery'
import { useConnectionPermissions } from '@/hooks/usePermissions'

const styles = stylex.create({
  popup: {
    position: 'relative',
    width: '100%',
    maxWidth: '64rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    boxShadow: 'var(--shadow-popup)',
    display: 'flex',
    flexDirection: 'column',
    height: '70vh',
  },
  activeProcessesTitle: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  hint: {
    marginLeft: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 400,
    color: 'var(--color-gray-500)',
  },
  row2: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  refreshesInText: {
    display: { default: 'inline', '@media (width < 32rem)': 'none' },
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
    fontVariantNumeric: 'tabular-nums',
  },
  refreshCw: { width: '0.875rem', height: '0.875rem' },
  spinning: { animation: 'spin 1s linear infinite' },
  icon16: { width: '1rem', height: '1rem' },
  column: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: '0',
    padding: '1rem',
  },
  centered: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' },
  spinner: { width: '1.5rem', height: '1.5rem', color: 'var(--color-gray-400)' },
  noActiveProcessesBlock: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: 'var(--color-gray-500)',
  },
  actionsTableHead: { textAlign: 'center' },
  pidTableCell: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  tableCell: {
    maxWidth: '20rem',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
  },
  tableCell2: { fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  backdrop2: {
    position: 'fixed',
    inset: '0',
    zIndex: 60,
    backgroundColor: 'var(--backdrop)',
    backdropFilter: 'blur(2px)',
  },
  viewport2: {
    position: 'fixed',
    inset: '0',
    zIndex: 60,
    display: 'grid',
    placeItems: 'center',
    padding: '1rem',
  },
  popup2: {
    width: '100%',
    maxWidth: '28rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    padding: '1.5rem',
    boxShadow: 'var(--shadow-popup)',
  },
  areYouSureYouDescription: {
    marginTop: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-500)',
  },
  confirmPidText: { fontFamily: 'var(--font-mono)', fontWeight: 500 },
  footer: { marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' },
})

interface ProcessesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DatabaseTarget
}

function formatDuration(startTime: string | null): string {
  if (!startTime) return '-'
  const start = new Date(startTime)
  const now = new Date()
  const diffMs = now.getTime() - start.getTime()

  if (diffMs < 0) return '-'

  const seconds = Math.floor(diffMs / 1000)
  if (seconds < 60) return `${seconds}s`

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}m`

  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

function truncateQuery(query: string, maxLength = 50): string {
  if (!query) return '-'
  const singleLine = query.replace(/\s+/g, ' ').trim()
  if (singleLine.length <= maxLength) return singleLine
  return singleLine.slice(0, maxLength) + '...'
}

function getStateBadgeVariant(state: string): 'success' | 'warning' | 'muted' {
  switch (state) {
    case 'active':
      return 'success'
    case 'idle in transaction':
    case 'idle in transaction (aborted)':
      return 'warning'
    default:
      return 'muted'
  }
}

export function ProcessesModal({ open, onOpenChange, target }: ProcessesModalProps) {
  const { data: processes, isLoading, refetch, isRefetching } = useActiveProcesses(target, open)
  const { hasAdmin } = useConnectionPermissions(target.connectionId)
  const terminateProcess = useTerminateProcess()
  const [confirmPid, setConfirmPid] = useState<number | null>(null)
  const [countdown, setCountdown] = useState(5)

  // Countdown timer for auto-refresh
  useEffect(() => {
    if (!open) return

    const interval = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 5 : prev - 1))
    }, 1000)

    return () => clearInterval(interval)
  }, [open])

  // Reset countdown when data is refetched
  useEffect(() => {
    if (!isRefetching) {
      setCountdown(5)
    }
  }, [isRefetching])

  const handleTerminate = useCallback(async (pid: number) => {
    try {
      await terminateProcess.mutateAsync({ target, pid })
      toastManager.add({ type: 'success', title: `Process ${pid} terminated` })
      setConfirmPid(null)
    } catch (error) {
      toastManager.add({
        type: 'error',
        title: 'Failed to terminate process',
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }, [target, terminateProcess])

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
          <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
            <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
              {/* Header */}
              <div {...stylex.props(shared.modalHeader)}>
                <DialogPrimitive.Title {...stylex.props(styles.activeProcessesTitle)}>
                  Active processes
                  {processes && (
                    <span {...stylex.props(styles.hint)}>
                      ({processes.length})
                    </span>
                  )}
                </DialogPrimitive.Title>
                <div {...stylex.props(styles.row2)}>
                  <span {...stylex.props(styles.refreshesInText)}>Refreshes in {countdown}s</span>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Refresh"
                    onClick={() => refetch()}
                    disabled={isRefetching}
                  >
                    <RefreshCw className={cn(styles.refreshCw, isRefetching ? styles.spinning : undefined)} />
                    <span {...stylex.props(styles.refreshesInText)}>Refresh</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close"
                    onClick={() => onOpenChange(false)}
                  >
                    <X {...stylex.props(styles.icon16)} />
                  </Button>
                </div>
              </div>

              {/* Content */}
              <div {...stylex.props(styles.column)}>
                {isLoading ? (
                  <div {...stylex.props(styles.centered)}>
                    <Spinner {...stylex.props(styles.spinner)} />
                  </div>
                ) : !processes || processes.length === 0 ? (
                  <div {...stylex.props(styles.noActiveProcessesBlock)}>
                    No active processes
                  </div>
                ) : (
                  <div {...stylex.props(shared.modalBody)}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>PID</TableHead>
                          <TableHead>User</TableHead>
                          <TableHead>Database</TableHead>
                          <TableHead>Application</TableHead>
                          <TableHead>State</TableHead>
                          <TableHead>Query</TableHead>
                          <TableHead>Duration</TableHead>
                          {hasAdmin && (
                            <TableHead xstyle={styles.actionsTableHead}>Actions</TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {processes.map((process) => (
                          <TableRow key={process.pid}>
                            <TableCell xstyle={styles.pidTableCell}>
                              {process.pid}
                            </TableCell>
                            <TableCell>{process.usename || '-'}</TableCell>
                            <TableCell>{process.datname}</TableCell>
                            <TableCell>{process.applicationName || '-'}</TableCell>
                            <TableCell>
                              <Badge variant={getStateBadgeVariant(process.state)} size="sm">
                                {process.state || 'unknown'}
                              </Badge>
                            </TableCell>
                            <TableCell
                              xstyle={styles.tableCell}
                              title={process.query}
                            >
                              {truncateQuery(process.query)}
                            </TableCell>
                            <TableCell xstyle={styles.tableCell2}>
                              {formatDuration(process.queryStart || null)}
                            </TableCell>
                            {hasAdmin && (
                              <TableCell xstyle={styles.actionsTableHead}>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Terminate process ${process.pid}`}
                                  onClick={() => setConfirmPid(process.pid)}
                                  disabled={terminateProcess.isPending}
                                >
                                  <XCircle {...stylex.props(styles.icon16)} />
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

            </DialogPrimitive.Popup>
          </DialogPrimitive.Viewport>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Confirmation Dialog */}
      <AlertDialogPrimitive.Root
        open={confirmPid !== null}
        onOpenChange={(isOpen) => !isOpen && setConfirmPid(null)}
      >
        <AlertDialogPrimitive.Portal>
          <AlertDialogPrimitive.Backdrop {...stylex.props(styles.backdrop2)} />
          <AlertDialogPrimitive.Viewport {...stylex.props(styles.viewport2)}>
            <AlertDialogPrimitive.Popup {...stylex.props(styles.popup2)}>
              <AlertDialogPrimitive.Title {...stylex.props(styles.activeProcessesTitle)}>
                Terminate Process
              </AlertDialogPrimitive.Title>
              <AlertDialogPrimitive.Description {...stylex.props(styles.areYouSureYouDescription)}>
                Are you sure you want to terminate process <span {...stylex.props(styles.confirmPidText)}>{confirmPid}</span>?
                This will forcefully end the backend and any running queries.
              </AlertDialogPrimitive.Description>
              <div {...stylex.props(styles.footer)}>
                <Button variant="outline" onClick={() => setConfirmPid(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => confirmPid && handleTerminate(confirmPid)}
                  disabled={terminateProcess.isPending}
                >
                  {terminateProcess.isPending ? 'Terminating...' : 'Terminate'}
                </Button>
              </div>
            </AlertDialogPrimitive.Popup>
          </AlertDialogPrimitive.Viewport>
        </AlertDialogPrimitive.Portal>
      </AlertDialogPrimitive.Root>
    </>
  )
}
