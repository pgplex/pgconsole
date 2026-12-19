import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import type { ObjectType } from '../ObjectTree' // Used for SchemaTab.objectType
import { createId } from '@/lib/create-id'
import type { SqlFile } from '@/lib/sql-files'
import {
  DEFAULT_EDITOR_HEIGHT, DEFAULT_RIGHT_PANEL_WIDTH, DEFAULT_LEFT_SIDEBAR_WIDTH,
  loadWorkspaces, saveWorkspaceChanges,
  type ConnectionTabsState, type Workspaces,
} from './editor-storage'

export interface QueryTab {
  type: 'query'
  id: string
  name: string
  content: string
}

export interface SchemaTab {
  type: 'schema'
  id: string
  name: string
  schema: string
  table: string
  objectType?: ObjectType // 'table', 'view', 'materialized_view', 'function', 'procedure'
  arguments?: string // For function/procedure overloading
}

export type EditorTab = QueryTab | SchemaTab

export interface ColumnMetadata {
  name: string
  type: string
  tableName: string
  schemaName: string
  isPrimaryKey: boolean
  isNullable: boolean
  hasDefault: boolean
}

export interface QueryResult {
  columns: ColumnMetadata[]
  rows: Record<string, unknown>[]
  rowCount: number
  executionTime: number
  error?: string
}

// Simplified row tracking
export type RowStatus = 'normal' | 'staged-delete' | 'staged-update' | 'staged-insert'

export interface DisplayRow {
  data: Record<string, unknown>
  status: RowStatus
  originalData?: Record<string, unknown>  // For updates: original values for SQL generation and discard
  pinned?: boolean
}

export interface ResultTab {
  isCommitting?: boolean
  displayRows?: DisplayRow[]
  id: string
  title: string // e.g., "10:30:45" or "10:30:45 (1)" for multi-statement
  result: QueryResult
  sql?: string // Original SQL query for refresh
}

export type RowUpdate = ((rows: DisplayRow[]) => DisplayRow[]) | 'commit' | 'success' | 'failure'

// Keep the lock on the result so it survives closing the preview or switching databases.
export function applyRowUpdate(result: ResultTab, update: RowUpdate): ResultTab {
  if (update === 'commit') return { ...result, isCommitting: true }
  if (update === 'failure') return { ...result, isCommitting: false }
  if (update === 'success') {
    const displayRows = result.displayRows?.filter(row => row.status !== 'staged-delete')
      .map(row => ({ data: row.data, status: 'normal' as const, pinned: row.pinned }))
    return { ...result, isCommitting: false, displayRows }
  }
  if (result.isCommitting) return result
  const rows = result.displayRows ?? result.result.rows.map(data => ({ data, status: 'normal' as const }))
  return { ...result, displayRows: update(rows) }
}

interface RunningQuery {
  queryId: string
  controller: AbortController
  pid?: number
  cancellation?: 'pending' | 'failed'
}

export type RunningQueryUpdate = Pick<RunningQuery, 'pid' | 'cancellation'>

// PID and cancellation responses may arrive in either order, even after the tab starts another query.
export function applyRunningQueryUpdate(tabs: TabState[], queryId: string, update: RunningQueryUpdate) {
  return tabs.map(t => t.runningQuery?.queryId === queryId
    ? { ...t, runningQuery: { ...t.runningQuery, ...update } }
    : t)
}

export async function cancelRunningQuery(
  query: RunningQuery,
  cancel: (queryId: string) => Promise<{ cancelled: boolean }>,
  update: (queryId: string, change: RunningQueryUpdate) => void,
) {
  if (query.cancellation === 'pending') return
  // Stop later statements but keep the current result stream open until SQL finishes.
  query.controller.abort()
  update(query.queryId, { cancellation: 'pending' })
  try {
    const { cancelled } = await cancel(query.queryId)
    update(query.queryId, { cancellation: cancelled ? undefined : 'failed' })
  } catch {
    update(query.queryId, { cancellation: 'failed' })
  }
}

export interface TabState {
  runningQuery?: RunningQuery
  tab: EditorTab
  resultTabs: ResultTab[]
  activeResultTabId: string | null
  isExecuting: boolean
  editorHeight: number
  foldedRanges?: string[] // Array of "from:to" strings for folded regions
}

export type PanelTab = 'context' | 'chat'

export interface RightPanelState {
  open: boolean
  activeTab: PanelTab
  width: number
}

function getEmptyState(workspaces: Record<string, ConnectionTabsState>): ConnectionTabsState {
  return {
    tabs: [],
    activeTabId: '',
    tabCounter: 0,
    rightPanel: {
      open: true,
      activeTab: Object.values(workspaces)[0]?.rightPanel.activeTab ?? 'context',
      width: DEFAULT_RIGHT_PANEL_WIDTH,
    },
    leftSidebarWidth: DEFAULT_LEFT_SIDEBAR_WIDTH,
  }
}

function queryTab(current: ConnectionTabsState, tab: QueryTab, isExecuting = false): TabState {
  const active = current.tabs.find(t => t.tab.id === current.activeTabId)
  return {
    tab,
    resultTabs: [],
    activeResultTabId: null,
    isExecuting,
    editorHeight: active?.editorHeight ?? DEFAULT_EDITOR_HEIGHT,
  }
}

export function prependFileTabs(current: ConnectionTabsState, files: QueryTab[]): ConnectionTabsState {
  const names = new Set(current.tabs.map(t => t.tab.name))
  const added = files.map(file => {
    let name = file.name
    let index = 2
    while (names.has(name)) {
      name = `${file.name.slice(0, -4)} (${index++})${file.name.slice(-4)}`
    }
    names.add(name)
    return queryTab(current, { ...file, name })
  })
  return { ...current, tabs: [...added, ...current.tabs], activeTabId: added[0].tab.id }
}

const uninitialized: Workspaces = {}

export function useEditorTabs(workspace: string, connectionsReady: boolean) {
  const [workspaces, setWorkspaces] = useState<Workspaces>(uninitialized)
  const previous = useRef(uninitialized)

  // Restore once, after the connection list has supplied the migration defaults.
  if (connectionsReady && workspaces === uninitialized) {
    setWorkspaces(loadWorkspaces())
  }

  useEffect(() => {
    if (previous.current !== uninitialized) saveWorkspaceChanges(previous.current, workspaces)
    previous.current = workspaces
  }, [workspaces])

  const currentState = workspaces[workspace] ?? getEmptyState(workspaces)
  const tabs = currentState.tabs
  const activeTabId = currentState.activeTabId
  const rightPanel = currentState.rightPanel
  const leftSidebarWidth = currentState.leftSidebarWidth ?? DEFAULT_LEFT_SIDEBAR_WIDTH

  const activeTab = useMemo(
    () => tabs.find((t) => t.tab.id === activeTabId) ?? null,
    [tabs, activeTabId]
  )

  const setActiveTabId = useCallback((id: string) => {
    setWorkspaces((prev) => ({
      ...prev,
      [workspace]: {
        ...(prev[workspace] ?? getEmptyState(prev)),
        activeTabId: id,
      },
    }))
  }, [workspace])

  const setTabs = useCallback((updater: (prev: TabState[]) => TabState[]) => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      return {
        ...prev,
        [workspace]: {
          ...current,
          tabs: updater(current.tabs),
        },
      }
    })
  }, [workspace])

  const createTab = useCallback((content = '', options?: { isExecuting?: boolean }) => {
    // Generate unique ID immediately, before state update
    // This ensures tabId is available even if React defers the state callback
    const newTabId = createId()

    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      const newTab = queryTab(current, {
        type: 'query', id: newTabId, name: `SQL ${current.tabCounter + 1}`, content,
      }, options?.isExecuting)
      return {
        ...prev,
        [workspace]: {
          ...current,
          tabs: [newTab, ...current.tabs],
          activeTabId: newTabId,
          tabCounter: current.tabCounter + 1,
        },
      }
    })
    return newTabId
  }, [workspace])

  const openFileTabs = useCallback((files: SqlFile[]) => {
    const drafts: QueryTab[] = files.map(file => ({ ...file, id: createId(), type: 'query' }))
    const add = (states: Workspaces) => ({
      ...states,
      [workspace]: prependFileTabs(states[workspace] ?? getEmptyState(states), drafts),
    })
    // Read the latest drafts after file I/O. Commit the batch to storage before
    // mounting any editor, so a quota failure leaves the workspace untouched.
    const before = previous.current
    const next = add(before)
    if (!saveWorkspaceChanges(before, next)) {
      throw new Error('Browser storage is full or unavailable. Close unused tabs or open a smaller file.')
    }
    previous.current = next
    setWorkspaces(prev => prev === before ? next : add(prev))
    return drafts[0].id
  }, [workspace])

  const createSchemaTab = useCallback((schema: string, table: string, objectType?: ObjectType, args?: string) => {
    // Include args in tabId for function/procedure overloading
    const tabId = args !== undefined ? `schema.${schema}.${table}(${args})` : `schema.${schema}.${table}`

    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)

      // Check if tab already exists (inside updater to avoid race conditions)
      const existingTab = current.tabs.find((t) => t.tab.id === tabId)
      if (existingTab) {
        // Just switch to existing tab
        return {
          ...prev,
          [workspace]: {
            ...current,
            activeTabId: tabId,
          },
        }
      }

      // Create new tab
      const newTab: TabState = {
        tab: {
          type: 'schema',
          id: tabId,
          name: table,
          schema,
          table,
          objectType,
          arguments: args,
        },
        resultTabs: [],
        activeResultTabId: null,
        isExecuting: false,
        editorHeight: 0,
      }

      return {
        ...prev,
        [workspace]: {
          ...current,
          tabs: [newTab, ...current.tabs],
          activeTabId: tabId,
        },
      }
    })
    return tabId
  }, [workspace])

  const closeTab = useCallback((id: string) => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      const remaining = current.tabs.filter((t) => t.tab.id !== id)
      const newActiveId = current.activeTabId === id
        ? remaining[0]?.tab.id ?? ''
        : current.activeTabId
      return {
        ...prev,
        [workspace]: {
          ...current,
          tabs: remaining,
          activeTabId: newActiveId,
        },
      }
    })
  }, [workspace])

  const closeOtherTabs = useCallback((id: string) => {
    setTabs((prev) => prev.filter((t) => t.tab.id === id))
    setActiveTabId(id)
  }, [setTabs, setActiveTabId])

  const closeTabsToRight = useCallback((id: string) => {
    setTabs((prev) => {
      const index = prev.findIndex((t) => t.tab.id === id)
      if (index === -1) return prev
      return prev.slice(0, index + 1)
    })
  }, [setTabs])

  const closeAllTabs = useCallback(() => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      return {
        ...prev,
        [workspace]: { ...current, tabs: [], activeTabId: '' },
      }
    })
  }, [workspace])

  const updateTabContent = useCallback((id: string, content: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.tab.id === id && t.tab.type === 'query' && t.tab.content !== content
          ? { ...t, tab: { ...t.tab, content } } : t
      )
    )
  }, [setTabs])

  const formatTimestamp = () => {
    return new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  const setTabResults = useCallback((id: string, results: QueryResult[], options?: { isExecuting?: boolean; sql?: string }) => {
    const timeStr = formatTimestamp()

    const newResultTabs: ResultTab[] = results.map((result, index) => {
      const isCancelled = result.error?.toLowerCase().includes('cancel')
      let title = results.length > 1 ? `${timeStr} (${index + 1})` : timeStr
      if (isCancelled) {
        title += ' (cancelled)'
      }
      return {
        id: createId(),
        title,
        result,
        sql: options?.sql,
      }
    })

    setTabs((prev) =>
      prev.map((t) =>
        t.tab.id === id
          ? {
              ...t,
              runningQuery: undefined,
              resultTabs: [...newResultTabs, ...t.resultTabs],
              activeResultTabId: newResultTabs[0]?.id ?? t.activeResultTabId,
              ...(options?.isExecuting !== undefined && { isExecuting: options.isExecuting }),
            }
          : t
      )
    )
  }, [setTabs])

  const setActiveResultTab = useCallback((tabId: string, resultTabId: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.tab.id === tabId ? { ...t, activeResultTabId: resultTabId } : t
      )
    )
  }, [setTabs])

  // Staged edits and cancellation handles are in-memory only, just like results.
  const updateResultRows = useCallback((tabId: string, resultId: string, update: RowUpdate) => {
    setTabs(prev => prev.map(t => t.tab.id !== tabId ? t : {
      ...t,
      resultTabs: t.resultTabs.map(rt => rt.id === resultId ? applyRowUpdate(rt, update) : rt),
    }))
  }, [setTabs])

  const setTabExecuting = useCallback((id: string, isExecuting: boolean, runningQuery?: RunningQuery) => {
    setTabs((prev) =>
      prev.map((t) => (t.tab.id === id ? { ...t, isExecuting, runningQuery } : t))
    )
  }, [setTabs])

  const updateRunningQuery = useCallback((queryId: string, update: RunningQueryUpdate) => {
    setTabs(prev => applyRunningQueryUpdate(prev, queryId, update))
  }, [setTabs])

  const setEditorHeight = useCallback((id: string, height: number) => {
    setTabs((prev) =>
      prev.map((t) => (t.tab.id === id ? { ...t, editorHeight: height } : t))
    )
  }, [setTabs])

  const setFoldedRanges = useCallback((id: string, ranges: string[]) => {
    setTabs((prev) =>
      prev.map((t) => (t.tab.id === id ? { ...t, foldedRanges: ranges } : t))
    )
  }, [setTabs])

  const getFoldedRanges = useCallback((id: string): string[] => {
    const tab = tabs.find((t) => t.tab.id === id)
    return tab?.foldedRanges ?? []
  }, [tabs])

  const setRightPanelOpen = useCallback((open: boolean) => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      return {
        ...prev,
        [workspace]: {
          ...current,
          rightPanel: { ...current.rightPanel, open },
        },
      }
    })
  }, [workspace])

  const setRightPanelActiveTab = useCallback((activeTab: PanelTab) => {
    setWorkspaces((prev) => {
      // Update all workspaces with the same global active tab
      const updated: Record<string, ConnectionTabsState> = {}
      for (const [connId, connState] of Object.entries(prev)) {
        updated[connId] = {
          ...connState,
          rightPanel: { ...connState.rightPanel, activeTab },
        }
      }
      // Also update current workspace if it doesn't exist yet
      if (!updated[workspace]) {
        updated[workspace] = {
          ...getEmptyState(prev),
          rightPanel: { ...getEmptyState(prev).rightPanel, activeTab },
        }
      }
      return updated
    })
  }, [workspace])

  const setRightPanelWidth = useCallback((width: number) => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      return {
        ...prev,
        [workspace]: {
          ...current,
          rightPanel: { ...current.rightPanel, width },
        },
      }
    })
  }, [workspace])

  const setLeftSidebarWidth = useCallback((width: number) => {
    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      return {
        ...prev,
        [workspace]: {
          ...current,
          leftSidebarWidth: width,
        },
      }
    })
  }, [workspace])

  return {
    tabs,
    activeTab,
    activeTabId,
    setActiveTabId,
    createTab,
    openFileTabs,
    createSchemaTab,
    closeTab,
    closeOtherTabs,
    closeTabsToRight,
    closeAllTabs,
    updateTabContent,
    setTabResults,
    setActiveResultTab,
    updateResultRows,
    setTabExecuting,
    updateRunningQuery,
    setEditorHeight,
    setFoldedRanges,
    getFoldedRanges,
    rightPanel,
    setRightPanelOpen,
    setRightPanelActiveTab,
    setRightPanelWidth,
    leftSidebarWidth,
    setLeftSidebarWidth,
  }
}
