import * as stylex from '@stylexjs/stylex'
import selectors from './EditorArea.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useRef, useState, useCallback, useEffect } from 'react'
import { ChevronDown, Activity, FolderOpen, PanelLeft, PanelTop, Play, SquareTerminal } from 'lucide-react'
import { EditorTabs } from './EditorTabs'
import { QueryEditor, type QueryEditorHandle, type CursorPosition } from './QueryEditor'
import { QueryResults } from './QueryResults'
import { SchemaTabContent } from './SchemaTabContent'
import { ProcessesModal } from './ProcessesModal'
import { Button } from '../ui/button'
import { Kbd } from '../ui/kbd'
import { ResizeHandle } from '../ui/resize-handle'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from '../ui/menu'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import { cancelRunningQuery, type useEditorTabs, type QueryResult } from './hooks/useEditorTabs'
import type { SelectedObject } from './SQLEditorLayout'
import type { ObjectType } from './ObjectTree'
import { useQueryClient } from '@tanstack/react-query'
import { useExecuteSQL, useCancelQuery, invalidateSchemaQueries } from '../../hooks/useQuery'
import { useConnectionPermissions } from '../../hooks/usePermissions'
import { getEditorInfo, formatSql, formatSqlOneLine, parseSql, isDDLStatement } from '@/lib/sql'
import { aiClient } from '@/lib/connect-client'
import { isEditableElement, useKeyboardShortcut } from '@/hooks/use-keyboard-shortcuts'
import { readSqlFiles } from '@/lib/sql-files'
import { toastManager } from '../ui/toast'
import { schemaStore } from '@/lib/schema-store'

const styles = stylex.create({
  layout: { containerType: 'inline-size', position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' },
  content: {
    pointerEvents: 'none',
    position: 'absolute',
    inset: '0.25rem',
    zIndex: 50,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    borderStyle: 'dashed',
    borderWidth: '1px',
    borderColor: 'var(--primary)',
    backgroundColor: 'color-mix(in oklab, var(--background) 95%, transparent)',
    padding: '1rem',
    textAlign: 'center',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--primary)',
  },
  icon24: { width: '1.5rem', height: '1.5rem' },
  toolbar: {
    containerType: 'inline-size',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    height: '2.625rem',
    flexShrink: 0,
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
    overflow: 'hidden',
  },
  sidebarToggle: { marginInline: '0.375rem', color: 'var(--muted-foreground)' },
  emptyState: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--muted-foreground)',
  },
  actions: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.5rem' },
  pane: { flex: '1 1 0%', minHeight: '0' },
  queryToolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    minHeight: '2.875rem',
    flexShrink: 0,
    overflowX: 'auto',
    paddingInline: '0.5rem',
    paddingBlock: '0.125rem',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-white)',
  },
  kbd: {
    display: { default: 'inline-flex', '@media (pointer: coarse)': 'none' },
    height: 'auto',
    minWidth: '0',
    backgroundColor: 'transparent',
    paddingInline: '0',
    color: 'inherit',
    opacity: 0.75,
  },
  queryActions: { display: 'flex' },
  formatButton: { borderTopRightRadius: '0', borderBottomRightRadius: '0', borderRightWidth: '0' },
  button: { borderTopLeftRadius: '0', borderBottomLeftRadius: '0', paddingInline: '0.375rem' },
  chevronDown: { width: '0.875rem', height: '0.875rem', opacity: 0.5 },
  activity: { width: '0.875rem', height: '0.875rem' },
  splitPane: { flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: '0' },
  editorPane: { flexShrink: 0, display: 'flex', flexDirection: 'column' },
  editorContainer: { flex: '1 1 0%', minHeight: '0', position: 'relative' },
  statusBar: {
    height: '1.5rem',
    paddingInline: '0.5rem',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
  },
  tooltipTrigger: { cursor: 'default', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  lnText: { flexShrink: 0, marginLeft: '0.5rem', fontVariantNumeric: 'tabular-nums' },
})

interface EditorAreaProps {
  editorTabs: ReturnType<typeof useEditorTabs>
  target: DatabaseTarget
  selectedSchema: string | null
  sidebarOpen: boolean
  onSidebarToggle: () => void
  rightPanelOpen: boolean
  onRightPanelToggle: () => void
  onEditorReady?: (insertAtCursor: (text: string) => void) => void
  selectedObject: SelectedObject | null
  onGenerateSQL: (schema: string, objectName: string, objectType: ObjectType, sqlType: 'select' | 'insert' | 'update' | 'delete' | 'create_table' | 'alter_add_column') => void
  onExplainWithAI: (sql: string) => void
  onViewSchema: (schema: string, objectName: string, objectType: ObjectType, args?: string) => void
}

export function EditorArea({ editorTabs, target, selectedSchema, sidebarOpen, onSidebarToggle, rightPanelOpen, onRightPanelToggle, onEditorReady, selectedObject, onGenerateSQL, onExplainWithAI, onViewSchema }: EditorAreaProps) {
  const {
    tabs,
    activeTab,
    activeTabId,
    setActiveTabId,
    createTab,
    openFileTabs,
    closeTab,
    closeOtherTabs,
    closeTabsToRight,
    closeAllTabs,
    updateTabContent,
    setTabResults,
    setActiveResultTab,
    setTabExecuting,
    updateRunningQuery,
    setEditorHeight,
    setFoldedRanges,
    getFoldedRanges,
  } = editorTabs

  const queryClient = useQueryClient()
  const executeSQL = useExecuteSQL()
  const cancelQuery = useCancelQuery()
  const { hasExplain } = useConnectionPermissions(target.connectionId)
  const editorRef = useRef<QueryEditorHandle>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const fileInput = useRef<HTMLInputElement>(null)
  const focusAfterOpen = useRef<string | null>(null)
  const [draggingFiles, setDraggingFiles] = useState(false)

  const chooseFiles = () => fileInput.current?.click()
  const isMac = navigator.platform.includes('Mac')
  useKeyboardShortcut('open-sql-file', 'o', chooseFiles, {
    modifiers: [isMac ? 'meta' : 'ctrl'],
    allowInInputs: true,
    when: event => {
      // The shortcut provider matches either modifier. Preserve Ctrl+O in CodeMirror on macOS.
      if (event.defaultPrevented || event.repeat || (isMac ? event.ctrlKey : event.metaKey)) return false
      if (document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return false
      return !isEditableElement(event.target) ||
        (event.target instanceof Element && !!containerRef.current?.contains(event.target.closest('.cm-content')))
    },
  })

  const openFiles = async (files: File[]) => {
    if (!files.length) return
    try {
      const drafts = await readSqlFiles(files)
      // The layout is keyed by connection and database. A detached input
      // means the user left the original workspace while the files loaded.
      if (!fileInput.current) throw new Error('Workspace changed. Reopen the files in the intended database.')
      focusAfterOpen.current = openFileTabs(drafts)
    } catch (error) {
      toastManager.add({
        type: 'error',
        title: 'Could not open SQL files',
        description: error instanceof Error ? error.message : 'Choose readable UTF-8 files.',
      })
    }
  }

  useEffect(() => {
    if (activeTabId === focusAfterOpen.current) {
      editorRef.current?.focus()
      focusAfterOpen.current = null
    }
  }, [activeTabId])

  // Expose insertAtCursor to parent
  useEffect(() => {
    if (onEditorReady) {
      onEditorReady((text: string) => {
        editorRef.current?.insertAtCursor(text)
      })
    }
  }, [onEditorReady])
  const [cursorPosition, setCursorPosition] = useState<CursorPosition>({ line: 1, column: 1, offset: 0, length: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [processesOpen, setProcessesOpen] = useState(false)
  const [isRewriting, setIsRewriting] = useState(false)
  const [rewritingTooltipPos, setRewritingTooltipPos] = useState<number | null>(null)

  // 0 means equal split (50/50), 0 < value < 1 means ratio of container height
  // Values >= 1 are legacy pixel values, treat as equal split
  const storedHeight = activeTab?.editorHeight ?? 0
  const isEqualSplit = storedHeight === 0 || storedHeight >= 1
  const editorHeightPercent = isEqualSplit ? 50 : storedHeight * 100

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current || !activeTabId) return
      const containerRect = containerRef.current.getBoundingClientRect()
      const newHeight = e.clientY - containerRect.top
      // Calculate ratio and clamp between 0.1 and 0.9 (10% to 90%)
      const ratio = newHeight / containerRect.height
      const clampedRatio = Math.max(0.1, Math.min(ratio, 0.9))
      setEditorHeight(activeTabId, clampedRatio)
    }

    const handleMouseUp = () => {
      setIsDragging(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, activeTabId, setEditorHeight])

  const splitStatements = async (sql: string): Promise<{ text: string; offsetInSql: number }[]> => {
    const { statementRanges } = await getEditorInfo(sql)
    return statementRanges.length > 0
      ? statementRanges
          .map((r) => ({ text: sql.slice(r.from, r.to).trim(), offsetInSql: r.from }))
          .filter(s => s.text)
      : [{ text: sql.trim(), offsetInSql: 0 }]
  }

  const handleExecute = async (sqlFromKeymap?: string) => {
    if (!activeTab || activeTab.tab.type !== 'query' || activeTab.isExecuting) return

    // Use SQL from keymap if provided, otherwise get from editor ref (for button click)
    const sql = sqlFromKeymap ?? editorRef.current?.getSqlToExecute() ?? activeTab.tab.content
    if (!sql.trim()) return

    // Create new abort controller for this execution
    const controller = new AbortController()
    const { signal } = controller

    // Generate a unique query ID for this execution
    const queryId = `${activeTabId}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    setTabExecuting(activeTabId, true, { queryId, controller })
    editorRef.current?.setErrorLine(null)
    let ddlExecutedSuccessfully = false

    // Compute starting line of the executed sql within the full editor content
    const fullContent = editorRef.current?.getContent() ?? ''
    const sqlOffset = fullContent.indexOf(sql)
    const sqlStartLine = sqlOffset >= 0 ? fullContent.slice(0, sqlOffset).split('\n').length : 1

    try {
      const statements = await splitStatements(sql)

      // Execute each statement and collect results
      const results: QueryResult[] = []
      for (const { text: stmt, offsetInSql } of statements) {
        // Check if cancelled before each statement - just stop, don't add result for unexecuted statements
        if (signal.aborted) {
          break
        }

        try {
          // Build search_path: selected schema first, then public (if not already public)
          const searchPath = selectedSchema
            ? (selectedSchema === 'public' ? 'public' : `${selectedSchema}, public`)
            : undefined

          const result = await executeSQL.mutateAsync({
            target,
            sql: stmt,
            queryId,
            searchPath,
            onPid: (pid) => updateRunningQuery(queryId, { pid }),
          })

          if (result.error) {
            results.push({
              columns: [],
              rows: [],
              rowCount: 0,
              executionTime: result.executionTime,
              error: result.error,
            })
            // Highlight the error line in the editor gutter
            const match = result.error.match(/^ERROR at Line (\d+):/)
            if (match) {
              const errorLineInStmt = parseInt(match[1], 10)
              const linesBeforeStmt = sql.slice(0, offsetInSql).split('\n').length - 1
              editorRef.current?.setErrorLine(sqlStartLine + linesBeforeStmt + errorLineInStmt - 1)
            }
          } else {
            results.push({
              columns: result.columns,
              rows: result.rows,
              rowCount: result.rowCount,
              executionTime: result.executionTime,
            })

            // Check if this was a DDL statement that succeeded
            if (!ddlExecutedSuccessfully) {
              try {
                const parsed = await parseSql(stmt)
                if (parsed.statements.length > 0 && isDDLStatement(parsed.statements[0].kind)) {
                  ddlExecutedSuccessfully = true
                }
              } catch {
                // Ignore parse errors - statement already executed successfully
              }
            }
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Query execution failed'
          results.push({
            columns: [],
            rows: [],
            rowCount: 0,
            executionTime: 0,
            error: errorMessage,
          })
          // If cancelled, stop processing remaining statements
          if (signal.aborted) {
            break
          }
        }
      }

      setTabResults(activeTabId, results, { isExecuting: false, sql })

      // Refresh schema if any DDL statement executed successfully
      if (ddlExecutedSuccessfully) {
        invalidateSchemaQueries(queryClient, target)
      }
    } catch (err) {
      // If something went wrong before results could be set, show error and clear executing state
      setTabResults(activeTabId, [{
        columns: [],
        rows: [],
        rowCount: 0,
        executionTime: 0,
        error: err instanceof Error ? err.message : 'Query execution failed',
      }], { isExecuting: false })
    }
  }

  const handleCancelQuery = async () => {
    const running = activeTab?.runningQuery
    if (!running) return
    await cancelRunningQuery(running, queryId => cancelQuery.mutateAsync({ target, queryId }), updateRunningQuery)
  }

  const handleRefreshQuery = useCallback(async (sql: string) => {
    if (!activeTab || activeTab.tab.type !== 'query') return
    // Execute the query to refresh results
    await handleExecute(sql)
  }, [activeTab, handleExecute])

  const handleExplain = useCallback(async () => {
    const sql = editorRef.current?.getSqlToExecute()
    if (!sql?.trim()) return

    const statements = await splitStatements(sql)
    const explainableKinds = new Set(['select', 'insert', 'update', 'delete'])

    const explainQueries = await Promise.all(
      statements.map(async ({ text: stmt }) => {
        const parsed = await parseSql(stmt)
        if (parsed.statements.length > 0 && explainableKinds.has(parsed.statements[0].kind)) {
          return `EXPLAIN ${stmt}`
        }
        return null
      })
    )

    const validQueries = explainQueries.filter(Boolean) as string[]
    if (validQueries.length === 0) return

    handleExecute(validQueries.join(';\n'))
  }, [handleExecute])

  const handleFormat = useCallback(async (mode: 'pretty' | 'oneline' = 'pretty') => {
    if (!activeTab || activeTab.tab.type !== 'query') return

    const selection = editorRef.current?.getSelection()

    if (selection) {
      const formatted = mode === 'oneline'
        ? formatSqlOneLine(selection.text)
        : await formatSql(selection.text)
      editorRef.current?.replaceRange(selection.from, selection.to, formatted)
    } else {
      const content = editorRef.current?.getContent() ?? activeTab.tab.content
      const formatted = mode === 'oneline'
        ? formatSqlOneLine(content)
        : await formatSql(content)
      editorRef.current?.replaceRange(0, content.length, formatted)
    }
  }, [activeTab])

  const handleExplainWithAIFromEditor = useCallback(() => {
    const sql = editorRef.current?.getSqlToExecute()
    if (sql?.trim()) {
      onExplainWithAI(sql)
    }
  }, [onExplainWithAI])

  const handleRewriteWithAIFromEditor = useCallback(async () => {
    if (!activeTab || activeTab.tab.type !== 'query' || isRewriting) return

    // Get active statement range for tooltip positioning and rewriting
    const statementRange = await editorRef.current?.getActiveStatementRange()
    if (!statementRange) return

    const { from, to } = statementRange

    // Get the SQL to rewrite (active statement)
    const sql = editorRef.current?.getSqlToExecute()
    if (!sql?.trim()) return

    // Calculate tooltip position: beginning of the line where statement starts
    const tooltipPos = editorRef.current?.getTooltipPosition(from) ?? from

    setIsRewriting(true)
    setRewritingTooltipPos(tooltipPos)

    try {
      // Get AI providers
      const providersResponse = await aiClient.listAIProviders({})
      const providers = providersResponse.providers || []

      if (providers.length === 0) {
        // No AI providers configured - silently fail or show a toast
        setIsRewriting(false)
        setRewritingTooltipPos(null)
        return
      }

      // Use first available provider
      const selectedProvider = providers[0].id

      // Get schemas to send
      const selectedSchemaName = schemaStore.getSelectedSchema()
      const schemas = selectedSchemaName ? [selectedSchemaName] : []

      const response = await aiClient.rewriteSQL({
        ...target,
        providerId: selectedProvider,
        sql,
        schemas,
      })

      if (response.error || !response.sql) {
        setIsRewriting(false)
        setRewritingTooltipPos(null)
        return
      }

      const formattedSql = await formatSql(response.sql)

      // Replace the active statement in the editor
      editorRef.current?.replaceRange(from, to, formattedSql)
    } catch (err) {
      console.error('Failed to rewrite SQL:', err)
    } finally {
      setIsRewriting(false)
      setRewritingTooltipPos(null)
    }
  }, [activeTab, target, isRewriting])

  const handleFixWithAI = useCallback(async (errorMessage: string, errorFrom: number) => {
    if (!activeTab || activeTab.tab.type !== 'query' || isRewriting) return

    const content = editorRef.current?.getContent() ?? activeTab.tab.content

    // Try to find statement ranges, but if parsing fails (due to syntax errors),
    // fall back to using the entire content
    const { statementRanges } = await getEditorInfo(content)

    let from = 0
    let to = content.length

    if (statementRanges.length > 0) {
      // Find the statement containing the error
      const statement = statementRanges.find(r => errorFrom >= r.from && errorFrom <= r.to)
      if (statement) {
        from = statement.from
        to = statement.to
      }
    }

    const sql = content.slice(from, to)

    // Calculate tooltip position: beginning of the line where statement starts
    const tooltipPos = editorRef.current?.getTooltipPosition(from) ?? from

    setIsRewriting(true)
    setRewritingTooltipPos(tooltipPos)

    try {
      // Get AI providers
      const providersResponse = await aiClient.listAIProviders({})
      const providers = providersResponse.providers || []

      if (providers.length === 0) {
        setIsRewriting(false)
        setRewritingTooltipPos(null)
        return
      }

      // Use first available provider
      const selectedProvider = providers[0].id

      // Get schemas to send
      const selectedSchemaName = schemaStore.getSelectedSchema()
      const schemas = selectedSchemaName ? [selectedSchemaName] : []

      const response = await aiClient.fixSQL({
        ...target,
        providerId: selectedProvider,
        sql,
        errorMessage,
        schemas,
      })

      if (response.error || !response.sql) {
        setIsRewriting(false)
        setRewritingTooltipPos(null)
        return
      }

      const formattedSql = await formatSql(response.sql)

      // Replace the erroring statement in the editor
      editorRef.current?.replaceRange(from, to, formattedSql)
    } catch (err) {
      console.error('Failed to fix SQL:', err)
    } finally {
      setIsRewriting(false)
      setRewritingTooltipPos(null)
    }
  }, [activeTab, target, isRewriting])

  return (
    <div
      {...stylex.props(styles.layout)}
      onDragOverCapture={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'copy'
        setDraggingFiles(true)
      }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
          setDraggingFiles(false)
        }
      }}
      onDropCapture={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.stopPropagation()
        setDraggingFiles(false)
        void openFiles(Array.from(event.dataTransfer.files))
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept=".sql"
        multiple
        hidden
        onChange={event => {
          void openFiles(Array.from(event.currentTarget.files ?? []))
          event.currentTarget.value = ''
        }}
      />
      {draggingFiles && (
        <div {...stylex.props(styles.content)}>
          <FolderOpen {...stylex.props(styles.icon24)} />
          Drop SQL files to open in new tabs
        </div>
      )}
      <div {...stylex.props(styles.toolbar)}>
        <Tooltip>
          <TooltipTrigger render={
            <Button
              variant="ghost"
              size="icon-sm"
              xstyle={styles.sidebarToggle}
              onClick={onSidebarToggle}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? 'Hide objects' : 'Show objects'}
            >
              <PanelLeft className={selectors.panelLeft} />
              <PanelTop className={selectors.panelTop} />
            </Button>
          } />
          <TooltipContent side="bottom">{sidebarOpen ? 'Hide objects' : 'Show objects'}</TooltipContent>
        </Tooltip>
        <EditorTabs
          tabs={tabs}
          activeTabId={activeTabId}
          onTabSelect={setActiveTabId}
          onTabClose={closeTab}
          onCloseOthers={closeOtherTabs}
          onCloseToRight={closeTabsToRight}
          onCloseAll={closeAllTabs}
          onOpenFile={chooseFiles}
          rightPanelOpen={rightPanelOpen}
          onRightPanelToggle={onRightPanelToggle}
        />
      </div>
      {!activeTab ? (
        <div {...stylex.props(styles.emptyState)}>
          <SquareTerminal size={26} />
          <p>No open tabs</p>
          <div {...stylex.props(styles.actions)}>
            <Button size="sm" onClick={() => createTab()}>New query</Button>
            <Button variant="outline" size="sm" onClick={chooseFiles}>Open SQL file…</Button>
          </div>
        </div>
      ) : activeTab.tab.type === 'schema' ? (
        <div {...stylex.props(styles.pane)}>
          <SchemaTabContent
            target={target}
            schema={activeTab.tab.schema}
            table={activeTab.tab.table}
            objectType={activeTab.tab.objectType}
            arguments={activeTab.tab.arguments}
            onNewQuery={createTab}
            onViewSchema={onViewSchema}
            onExplainWithAI={onExplainWithAI}
          />
        </div>
      ) : (
        <>
          <div className={cn(styles.queryToolbar, selectors.queryToolbar)} onMouseDown={(e) => e.preventDefault()}>
            <Button
              size="sm"
              onClick={() => handleExecute()}
              disabled={activeTab.isExecuting}
            >
              <Play size={14} fill="currentColor" /> Run
              <Kbd xstyle={styles.kbd}>
                {navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}↵
              </Kbd>
            </Button>
            {hasExplain && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExplain}
                disabled={activeTab.isExecuting}
              >
                Explain
              </Button>
            )}
            <div {...stylex.props(styles.queryActions)}>
              <Button
                variant="outline"
                size="sm"
                disabled={activeTab.isExecuting}
                onClick={() => handleFormat('pretty')}
                xstyle={styles.formatButton}
              >
                Format
              </Button>
              <Menu>
                <MenuTrigger
                  render={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={activeTab.isExecuting}
                      aria-label="Formatting options"
                      xstyle={styles.button}
                    >
                      <ChevronDown {...stylex.props(styles.chevronDown)} />
                    </Button>
                  }
                />
                <MenuPopup align="end">
                  <MenuItem onClick={() => handleFormat('pretty')}>
                    Format
                  </MenuItem>
                  <MenuItem onClick={() => handleFormat('oneline')}>
                    Format to 1 line
                  </MenuItem>
                </MenuPopup>
              </Menu>
            </div>
            {selectedObject && (selectedObject.type === 'table' || selectedObject.type === 'view' || selectedObject.type === 'materialized_view') && (
              <Menu>
                <MenuTrigger
                  render={
                    <Button variant="outline" size="sm" aria-label="Quick SQL">
                      <span className={selectors.quickLabel}>Quick SQL</span>
                      <span className={selectors.shortLabel}>SQL</span>
                      <ChevronDown {...stylex.props(styles.chevronDown)} />
                    </Button>
                  }
                />
                <MenuPopup>
                  <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'select')}>
                    SELECT
                  </MenuItem>
                  {selectedObject.type === 'table' && (
                    <>
                      <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'insert')}>
                        INSERT
                      </MenuItem>
                      <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'update')}>
                        UPDATE
                      </MenuItem>
                      <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'delete')}>
                        DELETE
                      </MenuItem>
                      <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'create_table')}>
                        CREATE TABLE
                      </MenuItem>
                      <MenuItem onClick={() => onGenerateSQL(selectedObject.schema, selectedObject.name, selectedObject.type, 'alter_add_column')}>
                        ALTER TABLE ADD COLUMN
                      </MenuItem>
                    </>
                  )}
                </MenuPopup>
              </Menu>
            )}
            <Button
              variant="outline"
              size="sm"
              aria-label="Processes"
              title="Processes"
              onClick={() => setProcessesOpen(true)}
            >
              <Activity {...stylex.props(styles.activity)} />
              <span className={selectors.processLabel}>Processes</span>
            </Button>
          </div>
          <div ref={containerRef} {...stylex.props(styles.splitPane)}>
            <div
              style={{
                height: `${editorHeightPercent}%`,
                // Leave space for the result toolbar, headings, a row, and the status bar.
                maxHeight: isEqualSplit ? 'max(3.75rem, 100% - 8.25rem)' : undefined,
              }}
              className={stylex.props(styles.editorPane).className}
            >
              <div {...stylex.props(styles.editorContainer)}>
                <QueryEditor
                  ref={editorRef}
                  key={activeTabId}
                  value={activeTab.tab.content}
                  onChange={(content) => {
                    updateTabContent(activeTabId, content)
                  }}
                  onExecute={handleExecute}
                  onCursorChange={setCursorPosition}
                  tabId={activeTabId}
                  initialFoldedRanges={getFoldedRanges(activeTabId)}
                  onFoldChange={(ranges) => setFoldedRanges(activeTabId, ranges)}
                  onRun={() => handleExecute()}
                  onExplain={hasExplain ? handleExplain : undefined}
                  onFormat={() => handleFormat('pretty')}
                  onExplainWithAI={handleExplainWithAIFromEditor}
                  onRewriteWithAI={handleRewriteWithAIFromEditor}
                  onFixWithAI={handleFixWithAI}
                  isRewriting={isRewriting}
                  rewritingTooltipPos={rewritingTooltipPos}
                />
              </div>
              <div {...stylex.props(styles.statusBar)}>
                <Tooltip>
                  <TooltipTrigger {...stylex.props(styles.tooltipTrigger)}>
                    search_path: {selectedSchema && selectedSchema !== 'public'
                      ? `${selectedSchema}, public`
                      : 'public'}
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    Schema search path for queries
                  </TooltipContent>
                </Tooltip>
                <span {...stylex.props(styles.lnText)}>
                  Ln {cursorPosition.line}, Col {cursorPosition.column}, Pos {cursorPosition.offset}/{cursorPosition.length}
                </span>
              </div>
            </div>
            <ResizeHandle
              direction="horizontal"
              isDragging={isDragging}
              onMouseDown={handleMouseDown}
            />
            <div {...stylex.props(styles.pane)}>
              <QueryResults
                resultTabs={activeTab.resultTabs}
                activeResultTabId={activeTab.activeResultTabId}
                onResultTabChange={(resultTabId) => setActiveResultTab(activeTabId, resultTabId)}
                isExecuting={activeTab.isExecuting}
                onRowsChange={(id, update) => editorTabs.updateResultRows(activeTabId, id, update)}
                isCancelling={activeTab.runningQuery?.cancellation === 'pending'}
                cancelFailed={activeTab.runningQuery?.cancellation === 'failed'}
                executingPid={activeTab.runningQuery?.pid}
                onCancelQuery={handleCancelQuery}
                target={target}
                onRefreshQuery={handleRefreshQuery}
              />
            </div>
          </div>
        </>
      )}
      <ProcessesModal
        open={processesOpen}
        onOpenChange={setProcessesOpen}
        target={target}
      />
    </div>
  )
}
