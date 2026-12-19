import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MutationObserver, QueryClient } from '@tanstack/react-query'
import { getAISettings, migrateAISettings, saveAISettings } from '@/lib/ai/settings'
import { databaseKey } from '@/lib/database-target'
import { loadWorkspaces, migrateWorkspaces, saveWorkspaceChanges } from '@/components/sql-editor/hooks/editor-storage'
import {
  applyRowUpdate, applyRunningQueryUpdate, cancelRunningQuery, prependFileTabs, type ResultTab, type RunningQueryUpdate, type TabState,
} from '@/components/sql-editor/hooks/useEditorTabs'

const connection = { id: 'prod', database: 'billing', multiDatabase: true }
const target = { connectionId: 'prod', database: 'billing' }
const key = databaseKey(target)
const legacyKey = JSON.stringify([connection.id])
const draft = (content: string, id = 'q') => ({
  activeTabId: id,
  tabCounter: 1,
  rightPanelOpen: false,
  tabs: [{ tab: { type: 'query', id, name: 'SQL 1', content } }],
})
const result: ResultTab = {
  id: 'result',
  title: 'orders',
  result: { rows: [], columns: [], rowCount: 0, executionTime: 0 },
  displayRows: [
    { status: 'staged-delete', data: { id: 1 } },
    { status: 'staged-update', data: { id: 2, value: 42 }, originalData: { id: 2, value: 0 } },
    { status: 'staged-insert', data: { id: 3 } },
  ],
}

describe('workspace storage', () => {
  beforeEach(() => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: vi.fn((key: string, value: string) => data.set(key, value)),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('opens files in order without replacing drafts, results or the SQL tab counter', () => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({ byTarget: { [key]: draft('original') } }))
    const before = loadWorkspaces()
    const existing = before[key].tabs[0]
    existing.editorHeight = 0.6
    existing.resultTabs = [result]
    const files = ['a', 'b'].map(id => ({ type: 'query' as const, id, name: 'report.sql', content: id }))
    const opened = prependFileTabs(before[key], files)
    expect(opened.tabs[2]).toBe(existing)
    expect(opened.tabs[2].resultTabs[0]).toBe(result)
    expect(opened.tabs[0]).toMatchObject({ editorHeight: 0.6, resultTabs: [], isExecuting: false })
    expect(saveWorkspaceChanges(before, { [key]: opened })).toBe(true)
    const restored = loadWorkspaces()[key]
    expect(restored.activeTabId).toBe('a')
    expect(restored.tabCounter).toBe(1)
    expect(restored.tabs.map(t => t.tab)).toEqual([
      files[0], { ...files[1], name: 'report (2).sql' }, existing.tab,
    ])
    const reopened = prependFileTabs(restored, [{ ...files[0], id: 'c' }])
    expect(reopened.tabs[0].tab.name).toBe('report (3).sql')
  })

  it('reports a failed file save without losing previously stored drafts', () => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({ byTarget: { [key]: draft('original') } }))
    const before = loadWorkspaces()
    const opened = prependFileTabs(before[key], [{ type: 'query', id: 'a', name: 'new.sql', content: '' }])
    vi.mocked(localStorage.setItem).mockImplementationOnce(() => { throw new Error('quota') })
    expect(saveWorkspaceChanges(before, { [key]: opened })).toBe(false)
    expect(loadWorkspaces()).toEqual(before)
  })

  it.each([false, true])('migrates legacy drafts and layout to the resolved default (multi = %s)', multiDatabase => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({ byConnection: { prod: draft('select 1') } }))
    localStorage.setItem('pgconsole-layout', JSON.stringify({
      rightPanelActiveTab: 'chat',
      byConnection: { prod: { editorHeight: 245, leftSidebarWidth: 205, rightPanelWidth: 370 } },
    }))
    const connections = [{ ...connection, multiDatabase }]
    migrateWorkspaces(connections)
    migrateWorkspaces([{ ...connection, database: 'another' }])
    const restored = loadWorkspaces()
    expect(Object.keys(restored)).toEqual([key])
    expect(restored[key]).toMatchObject({
      activeTabId: 'q', leftSidebarWidth: 205, rightPanel: { open: false, activeTab: 'chat', width: 370 },
      tabs: [{ tab: { content: 'select 1' }, editorHeight: 245 }],
    })
  })

  it('keeps database drafts and dimensions when narrowing and expanding the database list', () => {
    const crm = databaseKey({ connectionId: connection.id, database: 'crm' })
    const single = { ...connection, multiDatabase: false }
    localStorage.setItem('pgconsole-editor', JSON.stringify({
      byTarget: { [key]: draft('billing query'), [crm]: draft('crm query') },
    }))
    localStorage.setItem('pgconsole-layout', JSON.stringify({
      byTarget: { [key]: { editorHeight: 280 }, [crm]: { editorHeight: 360 } },
    }))

    migrateWorkspaces([single])
    const narrowed = loadWorkspaces()
    expect(narrowed[key].tabs[0]).toMatchObject({ tab: { content: 'billing query' }, editorHeight: 280 })
    expect(narrowed[legacyKey]).toBeUndefined()

    migrateWorkspaces([connection])
    expect(loadWorkspaces()[crm].tabs[0]).toMatchObject({ tab: { content: 'crm query' }, editorHeight: 360 })
  })

  it('preserves existing database drafts and recovers divergent SQL with the same tab id', () => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({
      byTarget: { [legacyKey]: draft('legacy'), [key]: draft('new') },
    }))
    migrateWorkspaces([connection])
    migrateWorkspaces([connection])
    const state = loadWorkspaces()[key]
    expect(state.activeTabId).toBe('q')
    expect(state.tabs).toMatchObject([{ tab: { content: 'new' } }, { tab: { content: 'legacy' } }])
    expect(state.tabs[0].tab.id).not.toBe(state.tabs[1].tab.id)
  })

  it('ignores background results, pending edits and fold state, and saves layout independently', () => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({ byTarget: { [key]: draft('old') } }))
    const local = loadWorkspaces()
    const newer = JSON.stringify({ byTarget: { [key]: draft('new') } })
    localStorage.setItem('pgconsole-editor', newer)
    vi.mocked(localStorage.setItem).mockClear()
    const state = local[key]
    const updated = { ...state, tabs: [{ ...state.tabs[0], resultTabs: [result], foldedRanges: ['1:3'] }] }
    saveWorkspaceChanges(local, { [key]: updated })
    expect(localStorage.setItem).not.toHaveBeenCalled()
    saveWorkspaceChanges(local, { [key]: { ...state, leftSidebarWidth: 400 } })
    expect(localStorage.getItem('pgconsole-editor')).toBe(newer)
    saveWorkspaceChanges(local, { [key]: { ...state, rightPanel: { ...state.rightPanel, open: true } } })
    expect(loadWorkspaces()[key].tabs[0].tab).toMatchObject({ content: 'new' })
    expect(loadWorkspaces()[key].leftSidebarWidth).toBe(400)
  })

  it('saves SQL without reverting dimensions changed in another window', () => {
    localStorage.setItem('pgconsole-editor', JSON.stringify({ byTarget: { [key]: draft('old') } }))
    const local = loadWorkspaces()
    const layout = JSON.stringify({ byTarget: { [key]: { editorHeight: 300 } } })
    localStorage.setItem('pgconsole-layout', layout)
    const state = local[key]
    const tabs = state.tabs.map(t => ({ ...t, tab: { ...t.tab, content: 'edited' } }))
    saveWorkspaceChanges(local, { [key]: { ...state, tabs } })
    expect(localStorage.getItem('pgconsole-layout')).toBe(layout)
    expect(loadWorkspaces()[key].tabs[0].tab).toMatchObject({ content: 'edited' })
  })

  it('keeps newer AI preferences when both keys are present', () => {
    const old = { provider: 'legacy', schemaMode: 'current', customSchemas: [] }
    localStorage.setItem('pgconsole-ai', JSON.stringify({ byConnection: { prod: old } }))
    saveAISettings(target, { provider: 'preferred', schemaMode: 'all', customSchemas: [] })
    migrateAISettings([connection])
    expect(getAISettings(target)?.provider).toBe('preferred')
  })

  it.each([true, false])('restores AI preferences only on the default database (multi = %s)', multiDatabase => {
    const preferences = { provider: 'custom', schemaMode: 'custom', customSchemas: ['inventory'] }
    localStorage.setItem('pgconsole-ai', JSON.stringify({ byConnection: { prod: preferences } }))
    const connections = [{ ...connection, multiDatabase }]
    migrateAISettings(connections)
    expect(getAISettings(target)).toEqual(preferences)
    expect(getAISettings({ ...target, database: 'other' })).toBeUndefined()
    saveAISettings(target, { provider: 'changed', schemaMode: 'all', customSchemas: [] })
    migrateAISettings([{ ...connection, database: 'other' }])
    expect(getAISettings(target)?.provider).toBe('changed')
    expect(getAISettings({ ...target, database: 'other' })).toBeUndefined()
  })
})

describe('staged commits', () => {
  it('locks only the originating result until success, even if the preview unmounts', () => {
    const pending = applyRowUpdate(result, 'commit')
    const edit = vi.fn(() => [])
    expect(applyRowUpdate(pending, edit)).toBe(pending)
    expect(edit).not.toHaveBeenCalled()
    expect(applyRowUpdate({ ...result, id: 'other' }, edit).displayRows).toEqual([])
    const saved = applyRowUpdate(pending, 'success')
    expect(saved.isCommitting).toBe(false)
    expect(saved.displayRows).toMatchObject([
      { status: 'normal', data: { id: 2, value: 42 } },
      { status: 'normal', data: { id: 3 } },
    ])
  })

  it('preserves staged rows for editing and retry on failure', () => {
    const failed = applyRowUpdate(applyRowUpdate(result, 'commit'), 'failure')
    expect(failed.displayRows).toBe(result.displayRows)
    expect(applyRowUpdate(failed, rows => rows.slice(1)).displayRows).toHaveLength(2)
  })
})

describe('query cancellation', () => {
  const runningTab = (id: string): TabState => ({
    tab: { type: 'query', id, name: id, content: 'SELECT 1' },
    runningQuery: { queryId: id, controller: new AbortController() },
    isExecuting: true, resultTabs: [], activeResultTabId: null, editorHeight: 0,
  })

  it('keeps overlapping cancellations and retries independent across tabs', async () => {
    let tabs = [runningTab('a'), runningTab('b')]
    const update = (id: string, change: RunningQueryUpdate) => {
      tabs = applyRunningQueryUpdate(tabs, id, change)
    }
    const a = Promise.withResolvers<{ cancelled: boolean }>()
    const b = Promise.withResolvers<{ cancelled: boolean }>()
    const retry = Promise.withResolvers<{ cancelled: boolean }>()
    const request = vi.fn()
      .mockReturnValueOnce(a.promise)
      .mockReturnValueOnce(b.promise)
      .mockReturnValueOnce(retry.promise)
    // Both tabs share a mutation observer, which exposes only the latest request's status.
    const observer = new MutationObserver<{ cancelled: boolean }, Error, string>(new QueryClient(), { mutationFn: request })
    const cancel = (index: number) => cancelRunningQuery(tabs[index].runningQuery!, observer.mutate, update)
    const states = () => tabs.map(t => t.runningQuery?.cancellation)

    const first = cancel(0)
    expect(states()).toEqual(['pending', undefined])
    expect(tabs[1].runningQuery?.controller.signal.aborted).toBe(false)
    const second = cancel(1)
    update('a', { pid: 42 })
    expect(states()).toEqual(['pending', 'pending'])
    await cancel(0)
    expect(request).toHaveBeenCalledTimes(2)

    a.resolve({ cancelled: false })
    await first
    expect(states()).toEqual(['failed', 'pending'])
    const retried = cancel(0)
    expect(states()).toEqual(['pending', 'pending'])
    b.reject(new Error('connection failed'))
    await second
    expect(states()).toEqual(['pending', 'failed'])
    retry.resolve({ cancelled: true })
    await retried
    expect(states()).toEqual([undefined, 'failed'])
    expect(tabs[0].runningQuery?.pid).toBe(42)
    expect(request.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'a'])
  })

  it('ignores late cancellation and PID updates after completion or a new execution', () => {
    const tab = runningTab('a')
    const finished = { ...tab, isExecuting: false, runningQuery: undefined }
    const next = { ...tab, runningQuery: { queryId: 'next', controller: new AbortController() } }
    for (const state of [finished, next]) {
      expect(applyRunningQueryUpdate([state], 'a', { cancellation: 'failed' })[0]).toBe(state)
      expect(applyRunningQueryUpdate([state], 'a', { pid: 42 })[0]).toBe(state)
    }
  })
})
