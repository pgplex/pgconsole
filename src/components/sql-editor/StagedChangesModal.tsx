import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import type { CopyResult } from '@/lib/result-clipboard'
import { getAISettings } from '@/lib/ai/settings'
import type { DatabaseTarget } from '@/lib/database-target'
import { useRef, useEffect, useCallback, useMemo, useState } from 'react'
import { Play, X, Sparkles, Clipboard, Check } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { Button } from '@/components/ui/button'
import { toastManager } from '@/components/ui/toast'
import { Tooltip, TooltipTrigger, TooltipPopup } from '@/components/ui/tooltip'
import { pgHighlight } from './pg-highlight'
import { useSqlModuleReady, editorTheme } from './schema/shared'
import type { StagedChange } from '@/lib/staged-changes'
import { generateDeleteSQL, generateUpdateSQL, generateInsertSQL } from '@/lib/staged-changes'
import { RiskAssessmentModal } from './RiskAssessmentModal'
import { formatSql } from '@/lib/sql/format'

const styles = stylex.create({
  surface: {
    height: '100%',
    backgroundColor: 'var(--color-gray-50)',
    borderRadius: 'var(--radius-panel)',
    overflow: 'hidden',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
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
    height: '80vh',
  },
  header: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr) auto auto', '@media (width < 44rem)': 'minmax(0, 1fr) auto' },
    gap: '0.5rem',
  },
  row: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  actions: {
    gridColumn: { default: null, '@media (width < 44rem)': '1 / -1' },
    gridRow: { default: null, '@media (width < 44rem)': '2' },
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
  title: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  check: { width: '1rem', height: '1rem', color: 'var(--color-green-600)' },
  clipboard: { width: '1rem', height: '1rem' },
  sparkles: { width: '1rem', height: '1rem', marginRight: '0.25rem' },
  column: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: '0',
    padding: '1rem',
  },
  noStagedChangesBlock: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: 'var(--color-gray-500)',
  },
})

function generateSQL(change: StagedChange): string {
  if (change.type === 'delete') {
    return generateDeleteSQL(change)
  } else if (change.type === 'update') {
    return generateUpdateSQL(change)
  } else if (change.type === 'insert') {
    return generateInsertSQL(change)
  }
  return ''
}

interface StagedChangesModalProps {
  copyResult: CopyResult | undefined
  open: boolean
  onClose: () => void
  target: DatabaseTarget
  stagedChanges: StagedChange[]
  executingAll: boolean
  onExecuteAll: () => Promise<void>
}

function SQLPreview({ sql }: { sql: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const moduleReady = useSqlModuleReady()

  useEffect(() => {
    if (!containerRef.current || !moduleReady) return

    if (viewRef.current) {
      viewRef.current.destroy()
      viewRef.current = null
    }

    const state = EditorState.create({
      doc: sql,
      extensions: [
        EditorView.contentAttributes.of({ 'aria-label': 'Pending SQL changes', tabindex: '0' }),
        EditorView.editable.of(false),
        EditorState.readOnly.of(true),
        lineNumbers(),
        pgHighlight(),
        editorTheme(),
      ],
    })

    viewRef.current = new EditorView({ state, parent: containerRef.current })

    return () => {
      viewRef.current?.destroy()
      viewRef.current = null
    }
  }, [sql, moduleReady])

  return (
    <div
      ref={containerRef}
      {...stylex.props(styles.surface)}
    />
  )
}

export function StagedChangesModal({
  copyResult,
  open,
  onClose,
  target,
  stagedChanges,
  executingAll,
  onExecuteAll,
}: StagedChangesModalProps) {
  const [riskModalOpen, setRiskModalOpen] = useState(false)
  const aiProviderId = useMemo(() => open ? getAISettings(target)?.provider : undefined, [open, target])
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Auto-close when no staged changes remain
  useEffect(() => {
    if (open && stagedChanges.length === 0) {
      onClose()
    }
  }, [open, stagedChanges.length, onClose])

  // Combine all SQL statements from all staged changes, separated by newlines
  const allSQL = useMemo(() => {
    return stagedChanges
      .map((change) => generateSQL(change))
      .filter(sql => sql)
      .join('\n\n')
  }, [stagedChanges])

  // Format SQL for display
  const [formattedSQL, setFormattedSQL] = useState('')

  useEffect(() => {
    async function formatAllSQL() {
      if (!allSQL) {
        setFormattedSQL('')
        return
      }

      try {
        const formatted = await formatSql(allSQL)
        setFormattedSQL(formatted)
      } catch {
        // If formatting fails, fall back to unformatted SQL
        setFormattedSQL(allSQL)
      }
    }

    formatAllSQL()
  }, [allSQL])

  // Count total SQL statements
  const statementCount = useMemo(() => {
    return stagedChanges.reduce((count, change) => {
      const sql = generateSQL(change)
      // Count statements by counting semicolons (each statement ends with ;)
      return count + (sql.match(/;/g) || []).length
    }, 0)
  }, [stagedChanges])

  const handleExecuteAll = useCallback(async () => {
    try {
      await onExecuteAll()
      toastManager.add({ type: 'success', title: 'All changes executed successfully' })
    } catch (error) {
      toastManager.add({
        type: 'error',
        title: 'Failed to execute changes',
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }, [onExecuteAll])

  const handleCopy = useCallback(async () => {
    if (!copyResult) return
    await copyResult(formattedSQL || allSQL)
    setCopied(true)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
  }, [formattedSQL, allSQL, copyResult])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(shared.modalBackdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(shared.modalViewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            {/* Header */}
            <div {...stylex.props(shared.modalHeader, styles.header)}>
              <div {...stylex.props(styles.row)}>
                <DialogPrimitive.Title {...stylex.props(styles.title)}>
                  Preview Changes ({statementCount} {statementCount === 1 ? 'statement' : 'statements'})
                </DialogPrimitive.Title>
                {copyResult && (
                  <Tooltip>
                    <TooltipTrigger render={
                      <Button
                        aria-label="Copy all statements"
                        variant="ghost"
                        size="icon-sm"
                        onClick={handleCopy}
                        disabled={stagedChanges.length === 0}
                      >
                        {copied ? <Check {...stylex.props(styles.check)} /> : <Clipboard {...stylex.props(styles.clipboard)} />}
                      </Button>
                    } />
                    <TooltipPopup>{copied ? 'Copied!' : 'Copy all statements'}</TooltipPopup>
                  </Tooltip>
                )}
              </div>
              <div {...stylex.props(styles.row, styles.actions)}>
                {aiProviderId ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setRiskModalOpen(true)}
                    disabled={stagedChanges.length === 0}
                  >
                    <Sparkles {...stylex.props(styles.sparkles)} />
                    Assess Risk
                  </Button>
                ) : (
                  <Tooltip>
                    <TooltipTrigger render={<span />}>
                      <Button variant="secondary" size="sm" disabled>
                        <Sparkles {...stylex.props(styles.sparkles)} />
                        Assess Risk
                      </Button>
                    </TooltipTrigger>
                    <TooltipPopup>
                      Configure an AI provider in Settings to enable risk assessment
                    </TooltipPopup>
                  </Tooltip>
                )}
                <Button
                  size="sm"
                  onClick={handleExecuteAll}
                  disabled={executingAll || stagedChanges.length === 0}
                >
                  <Play {...stylex.props(styles.sparkles)} />
                  {executingAll ? 'Executing...' : 'Execute All'}
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close"
                onClick={onClose}
                disabled={executingAll}
              >
                <X {...stylex.props(styles.clipboard)} />
              </Button>
            </div>

            {/* Content */}
            <div {...stylex.props(styles.column)}>
              {stagedChanges.length === 0 ? (
                <div {...stylex.props(styles.noStagedChangesBlock)}>
                  No staged changes
                </div>
              ) : (
                <div {...stylex.props(shared.modalBody)}>
                  <SQLPreview sql={formattedSQL} />
                </div>
              )}
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>

      {/* Risk Assessment Modal */}
      {riskModalOpen && aiProviderId && (
        <RiskAssessmentModal
          open={riskModalOpen}
          onClose={() => setRiskModalOpen(false)}
          target={target}
          providerId={aiProviderId}
          sqlStatements={stagedChanges.map(change => generateSQL(change))}
        />
      )}
    </DialogPrimitive.Root>
  )
}
