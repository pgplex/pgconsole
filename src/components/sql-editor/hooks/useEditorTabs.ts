import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import type { ObjectType } from '../ObjectTree' // Used for SchemaTab.objectType
import { createId } from '@/lib/create-id'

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
  displayRows?: DisplayRow[]
  id: string
  title: string // e.g., "10:30:45" or "10:30:45 (1)" for multi-statement
  result: QueryResult
  sql?: string // Original SQL query for refresh
}

interface RunningQuery {
  queryId: string
  controller: AbortController
  pid?: number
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

// Defaults
const DEFAULT_EDITOR_HEIGHT = 0 // 0 means equal split (50/50)
const DEFAULT_RIGHT_PANEL_WIDTH = 320
const DEFAULT_LEFT_SIDEBAR_WIDTH = 240

interface ConnectionTabsState {
  tabs: TabState[]
  activeTabId: string
  tabCounter: number
  rightPanel: RightPanelState
  leftSidebarWidth: number
}

// ============ Content Storage (tabs, active states) ============
const CONTENT_STORAGE_KEY = 'pgconsole-editor'

interface PersistedTabContent {
  tab: EditorTab
}

interface PersistedConnectionContent {
  tabs: PersistedTabContent[]
  activeTabId: string
  tabCounter: number
  rightPanelOpen: boolean
}

interface PersistedContent {
  byTarget: Record<string, PersistedConnectionContent>
}

// ============ Layout Storage (dimensions) ============
const LAYOUT_STORAGE_KEY = 'pgconsole-layout'

interface PersistedConnectionLayout {
  editorHeight: number
  rightPanelWidth: number
  leftSidebarWidth: number
}

interface PersistedLayout {
  rightPanelActiveTab?: PanelTab // Global setting
  byTarget: Record<string, PersistedConnectionLayout>
}

// Migrate connection-only storage to one-element keys. Multi-database workspaces
// use [connectionId, database], so even IDs containing punctuation cannot collide.
function readWorkspaceStorage(stored: string) {
  const data = JSON.parse(stored)
  if (data.byTarget) return data
  const byTarget = Object.fromEntries(
    Object.entries(data.byConnection ?? {}).map(([id, value]) => [JSON.stringify([id]), value])
  )
  return { rightPanelActiveTab: data.rightPanelActiveTab, byTarget }
}

function loadContentFromStorage(): PersistedContent {
  try {
    const stored = localStorage.getItem(CONTENT_STORAGE_KEY)
    if (!stored) return { byTarget: {} }
    return readWorkspaceStorage(stored)
  } catch {
    return { byTarget: {} }
  }
}

function loadLayoutFromStorage(): PersistedLayout {
  try {
    const stored = localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!stored) return { byTarget: {} }
    return readWorkspaceStorage(stored)
  } catch {
    return { byTarget: {} }
  }
}

function loadFromStorage(): Record<string, ConnectionTabsState> {
  const content = loadContentFromStorage()
  const layout = loadLayoutFromStorage()
  const restored: Record<string, ConnectionTabsState> = {}
  const globalActiveTab = layout.rightPanelActiveTab ?? 'context'

  for (const [connId, connContent] of Object.entries(content.byTarget ?? {})) {
    const connLayout = layout.byTarget?.[connId]
    const editorHeight = connLayout?.editorHeight ?? DEFAULT_EDITOR_HEIGHT
    restored[connId] = {
      activeTabId: connContent.activeTabId,
      tabCounter: connContent.tabCounter || 0,
      rightPanel: {
        open: connContent.rightPanelOpen ?? true,
        activeTab: globalActiveTab,
        width: connLayout?.rightPanelWidth ?? DEFAULT_RIGHT_PANEL_WIDTH,
      },
      leftSidebarWidth: connLayout?.leftSidebarWidth ?? DEFAULT_LEFT_SIDEBAR_WIDTH,
      tabs: connContent.tabs.map((t) => ({
        tab: t.tab,
        resultTabs: [],
        activeResultTabId: null,
        isExecuting: false,
        editorHeight,
      })),
    }
  }
  return restored
}

function saveContentToStorage(tabsByConnection: Record<string, ConnectionTabsState>) {
  try {
    const toSave = loadContentFromStorage()

    for (const [connId, connState] of Object.entries(tabsByConnection)) {
      toSave.byTarget[connId] = {
        activeTabId: connState.activeTabId,
        tabCounter: connState.tabCounter,
        rightPanelOpen: connState.rightPanel.open,
        tabs: connState.tabs.map((t) => ({ tab: t.tab })),
      }
    }

    localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(toSave))
  } catch {
    // Ignore storage errors
  }
}

function saveLayoutToStorage(tabsByConnection: Record<string, ConnectionTabsState>) {
  try {
    const toSave = loadLayoutFromStorage()

    // Save global right panel active tab from any connection (they're all the same)
    const firstConnection = Object.values(tabsByConnection)[0]
    if (firstConnection) {
      toSave.rightPanelActiveTab = firstConnection.rightPanel.activeTab
    }

    for (const [connId, connState] of Object.entries(tabsByConnection)) {
      // Use the active tab's editor height, or the first tab's, or default
      const activeTab = connState.tabs.find((t) => t.tab.id === connState.activeTabId)
      const editorHeight = activeTab?.editorHeight ?? connState.tabs[0]?.editorHeight ?? DEFAULT_EDITOR_HEIGHT
      toSave.byTarget[connId] = {
        editorHeight,
        rightPanelWidth: connState.rightPanel.width,
        leftSidebarWidth: connState.leftSidebarWidth ?? DEFAULT_LEFT_SIDEBAR_WIDTH,
      }
    }

    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(toSave))
  } catch {
    // Ignore storage errors
  }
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

export function useEditorTabs(workspace: string) {
  const [workspaces, setWorkspaces] = useState<Record<string, ConnectionTabsState>>(loadFromStorage)
  const previous = useRef(workspaces)

  // Merge only changed workspaces so another browser tab's drafts aren't overwritten.
  useEffect(() => {
    const changed = Object.entries(workspaces).filter(([key, state]) => {
      const old = previous.current[key]
      // The active panel is global. Changing it also updates every inactive workspace.
      return old !== state && (key === workspace || !old || old.tabs !== state.tabs)
    })
    previous.current = workspaces
    if (!changed.length) return
    const updates = Object.fromEntries(changed)
    saveContentToStorage(updates)
    saveLayoutToStorage(updates)
  }, [workspaces, workspace])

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
    const newTabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

    setWorkspaces((prev) => {
      const current = prev[workspace] ?? getEmptyState(prev)
      // Inherit editor height from active tab, or use default (50/50) if no tabs
      const activeTab = current.tabs.find((t) => t.tab.id === current.activeTabId)
      const inheritedHeight = activeTab?.editorHeight ?? DEFAULT_EDITOR_HEIGHT
      const newTab: TabState = {
        tab: {
          type: 'query',
          id: newTabId,
          name: `SQL ${current.tabCounter + 1}`,
          content,
        },
        resultTabs: [],
        activeResultTabId: null,
        isExecuting: options?.isExecuting ?? false,
        editorHeight: inheritedHeight,
      }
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
        t.tab.id === id ? { ...t, tab: { ...t.tab, content } } : t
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
  const updateResultRows = useCallback((tabId: string, resultId: string, update: (rows: DisplayRow[]) => DisplayRow[]) => {
    setTabs(prev => prev.map(t => t.tab.id !== tabId ? t : {
      ...t,
      resultTabs: t.resultTabs.map(rt => {
        if (rt.id !== resultId) return rt
        const rows = rt.displayRows ?? rt.result.rows.map(data => ({ data, status: 'normal' as const }))
        return { ...rt, displayRows: update(rows) }
      }),
    }))
  }, [setTabs])

  const setTabExecuting = useCallback((id: string, isExecuting: boolean, runningQuery?: RunningQuery) => {
    setTabs((prev) =>
      prev.map((t) => (t.tab.id === id ? { ...t, isExecuting, runningQuery } : t))
    )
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
