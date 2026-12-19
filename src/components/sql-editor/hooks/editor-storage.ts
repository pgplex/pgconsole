import { createId } from '@/lib/create-id'
import { databaseKey } from '@/lib/database-target'
import type { Connection } from '@/gen/connection_pb'
import type { EditorTab, PanelTab, RightPanelState, TabState } from './useEditorTabs'

type WorkspaceConnection = Pick<Connection, 'id' | 'database' | 'multiDatabase'>
export type Workspaces = Record<string, ConnectionTabsState>

// Defaults
export const DEFAULT_EDITOR_HEIGHT = 0 // 0 means equal split (50/50)
export const DEFAULT_RIGHT_PANEL_WIDTH = 320
export const DEFAULT_LEFT_SIDEBAR_WIDTH = 240

export interface ConnectionTabsState {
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

function writeStorage(key: string, value: PersistedContent | PersistedLayout) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage may be unavailable or full.
  }
}

function mergeDrafts(current: PersistedConnectionContent, legacy: PersistedConnectionContent) {
  const existing = new Map(current.tabs.map(({ tab }) => [tab.id, tab]))
  const additional: PersistedTabContent[] = []
  for (const { tab } of legacy.tabs) {
    const other = existing.get(tab.id)
    if (!other) {
      additional.push({ tab })
    } else if (tab.type === 'query' && (other.type !== 'query' || tab.content !== other.content)) {
      additional.push({ tab: { ...tab, id: createId() } })
    }
  }
  return {
    ...current,
    tabs: [...current.tabs, ...additional],
    activeTabId: current.activeTabId || legacy.activeTabId,
    tabCounter: Math.max(current.tabCounter || 0, legacy.tabCounter || 0),
  }
}

export function migrateWorkspaces(connections: WorkspaceConnection[]) {
  if (!connections.some(c => c.multiDatabase)) return
  const content = loadContentFromStorage()
  const layout = loadLayoutFromStorage()
  // Move connection-only drafts once, regardless of the database in the initial URL.
  let movedContent = false
  let movedLayout = false
  for (const { id, database, multiDatabase } of connections) {
    if (!multiDatabase) continue
    const oldKey = JSON.stringify([id])
    const key = databaseKey({ connectionId: id, database })
    const legacy = content.byTarget[oldKey]
    if (legacy) {
      const current = content.byTarget[key]
      content.byTarget[key] = current ? mergeDrafts(current, legacy) : legacy
      delete content.byTarget[oldKey]
      movedContent = true
    }
    if (layout.byTarget[oldKey]) {
      layout.byTarget[key] ??= layout.byTarget[oldKey]
      delete layout.byTarget[oldKey]
      movedLayout = true
    }
  }
  if (movedContent) writeStorage(CONTENT_STORAGE_KEY, content)
  if (movedLayout) writeStorage(LAYOUT_STORAGE_KEY, layout)
}

export function loadWorkspaces(): Workspaces {
  const content = loadContentFromStorage()
  const layout = loadLayoutFromStorage()
  const restored: Workspaces = {}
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

function dimensions(state: ConnectionTabsState): PersistedConnectionLayout {
  const activeTab = state.tabs.find(t => t.tab.id === state.activeTabId)
  return {
    editorHeight: activeTab?.editorHeight ?? state.tabs[0]?.editorHeight ?? DEFAULT_EDITOR_HEIGHT,
    rightPanelWidth: state.rightPanel.width,
    leftSidebarWidth: state.leftSidebarWidth,
  }
}

// Result updates replace TabState objects but preserve the immutable EditorTab.
// Compare only persisted fields and merge changes into the latest browser storage.
export function saveWorkspaceChanges(previous: Workspaces, next: Workspaces) {
  let content: PersistedContent | undefined
  let layout: PersistedLayout | undefined
  for (const [key, state] of Object.entries(next)) {
    const old = previous[key]
    if (old === state) continue

    const tabsChanged = !old || old.tabs.length !== state.tabs.length ||
      state.tabs.some((t, index) => t.tab !== old.tabs[index].tab)
    if (tabsChanged || old.activeTabId !== state.activeTabId || old.tabCounter !== state.tabCounter ||
      old.rightPanel.open !== state.rightPanel.open) {
      content ??= loadContentFromStorage()
      const saved = content.byTarget[key]
      content.byTarget[key] = {
        tabs: tabsChanged || !saved ? state.tabs.map(t => ({ tab: t.tab })) : saved.tabs,
        activeTabId: saved && old?.activeTabId === state.activeTabId ? saved.activeTabId : state.activeTabId,
        tabCounter: Math.max(saved?.tabCounter ?? 0, state.tabCounter),
        rightPanelOpen: saved && old?.rightPanel.open === state.rightPanel.open ? saved.rightPanelOpen : state.rightPanel.open,
      }
    }

    const size = dimensions(state)
    const before = old && dimensions(old)
    if (!before || size.editorHeight !== before.editorHeight ||
      size.rightPanelWidth !== before.rightPanelWidth || size.leftSidebarWidth !== before.leftSidebarWidth) {
      layout ??= loadLayoutFromStorage()
      layout.byTarget[key] = size
    }
    if (state.rightPanel.activeTab !== old?.rightPanel.activeTab) {
      layout ??= loadLayoutFromStorage()
      layout.rightPanelActiveTab = state.rightPanel.activeTab
    }
  }
  if (content) writeStorage(CONTENT_STORAGE_KEY, content)
  if (layout) writeStorage(LAYOUT_STORAGE_KEY, layout)
}
