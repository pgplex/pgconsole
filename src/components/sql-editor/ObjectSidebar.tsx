import * as stylex from '@stylexjs/stylex'
import selectors from './ObjectSidebar.module.css'
import { cn } from '@/lib/utils'
import { DatabaseSelector } from './DatabaseSelector'
import type { useDatabases } from '@/hooks/useQuery'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState } from 'react'
import { RefreshCw, SquarePen } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { SearchInput } from '../ui/search-input'
import { SchemaSelector } from './SchemaSelector'
import { ObjectTree, type ObjectType } from './ObjectTree'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import { useMaterializedViews, useFunctions, useProcedures, useRefreshSchemaCache, invalidateSchemaQueries, connectionKeys } from '../../hooks/useQuery'
import type { SelectedObject } from './SQLEditorLayout'

const styles = stylex.create({
  scrollRegion: {
    minHeight: '0',
    display: 'flex',
    flex: '1 1 0%',
    flexDirection: 'column',
    overflowY: 'auto',
  },
  sections: { padding: '0.75rem', paddingBottom: '0.5rem' },
  alertP: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--destructive)' },
  row: { display: 'flex', gap: '0.25rem', alignItems: 'center' },
  fixedSize: { flexShrink: 0 },

  spinning: { animation: 'spin 1s linear infinite' },
  error: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-red-500)',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    paddingInline: '1rem',
    textAlign: 'center',
    gap: '0.5rem',
  },
  errorMessageBlock: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-600)',
    maxWidth: '100%',
    overflowWrap: 'break-word',
  },
  retryHint: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--color-gray-500)' },
  centered: {
    flex: '1 1 0%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-gray-500)',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
  },
})

interface ObjectSidebarProps {
  target: DatabaseTarget
  databases?: ReturnType<typeof useDatabases>
  selectedObject: SelectedObject | null
  onObjectSelect: (obj: SelectedObject | null) => void
  onObjectDoubleClick: (schema: string, objectName: string, objectType: ObjectType) => void
  onViewSchema: (schema: string, objectName: string, objectType: ObjectType) => void
  onGenerateSQL?: (schema: string, objectName: string, objectType: ObjectType, sqlType: 'select' | 'insert' | 'update' | 'delete' | 'create_table' | 'alter_add_column') => void
  selectedSchema: string | null
  onSchemaChange: (schema: string | null) => void
  onNewQuery?: (content?: string) => string
  // Data passed from parent (fetched in useEditorNavigation)
  schemas: string[]
  tables: Array<{ name: string; type: string }>
  isSchemasLoading: boolean
  isTablesLoading: boolean
  isSchemasRefetching: boolean
  isTablesRefetching: boolean
  schemasError: Error | null
  tablesError: Error | null
}

export function ObjectSidebar({
  target,
  databases,
  selectedObject,
  onObjectSelect,
  onObjectDoubleClick,
  onViewSchema,
  onGenerateSQL,
  selectedSchema,
  onSchemaChange,
  onNewQuery,
  schemas,
  tables,
  isSchemasLoading,
  isTablesLoading,
  isSchemasRefetching,
  isTablesRefetching,
  schemasError,
  tablesError,
}: ObjectSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const queryClient = useQueryClient()

  // AI schema cache refresh
  const { mutate: refreshSchemaCache } = useRefreshSchemaCache()

  // Fetch materialized views, functions, and procedures
  const { data: materializedViewsData = [], isLoading: mvLoading, error: mvError, isFetching: mvFetching } = useMaterializedViews(target, selectedSchema || '')
  const { data: functionsData = [], isLoading: functionsLoading, error: functionsError, isFetching: fnFetching } = useFunctions(target, selectedSchema || '')
  const { data: proceduresData = [], isLoading: proceduresLoading, error: proceduresError, isFetching: procFetching } = useProcedures(target, selectedSchema || '')

  const isRefreshing = databases?.isFetching || isSchemasRefetching || isTablesRefetching || mvFetching || fnFetching || procFetching

  // Separate tables and views
  const tablesList = tables.filter(t => t.type === 'table')
  const viewsList = tables.filter(t => t.type === 'view')

  const isLoading = isSchemasLoading || isTablesLoading || mvLoading || functionsLoading || proceduresLoading
  const hasError = schemasError || tablesError || mvError || functionsError || proceduresError

  // Get the first error message
  const errorMessage = schemasError?.message || tablesError?.message || mvError?.message || functionsError?.message || proceduresError?.message

  const handleRefresh = async () => {
    if (databases) {
      const result = await databases.refetch()
      if (result.isError || !result.data?.includes(target.database)) return
    }
    invalidateSchemaQueries(queryClient, target)
    // Also refresh connection health indicator
    queryClient.invalidateQueries({ queryKey: [...connectionKeys.all, 'health', target.connectionId] })
    // Also refresh AI schema cache
    refreshSchemaCache({ target, schemas: selectedSchema ? [selectedSchema] : [] })
  }

  return (
    <div {...stylex.props(styles.scrollRegion)}>
      <div className={cn(styles.sections, selectors.sections)}>
        {databases?.data && <DatabaseSelector target={target} databases={databases.data} />}
        {databases?.error && <p role="alert" {...stylex.props(styles.alertP)}>{databases.error.message}</p>}
        <div {...stylex.props(styles.row)}>
          <SchemaSelector
            value={selectedSchema || ''}
            onChange={onSchemaChange}
            schemas={schemas}
            disabled={isSchemasLoading}
          />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  xstyle={styles.fixedSize}
                  aria-label="Refresh"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw className={cn(isRefreshing && styles.spinning)} />
                </Button>
              }
            />
            <TooltipContent side="bottom">
              Refresh
            </TooltipContent>
          </Tooltip>
          {onNewQuery && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="New blank query"
                    onClick={() => onNewQuery()}
                  >
                    <SquarePen />
                  </Button>
                }
              />
              <TooltipContent side="bottom">
                New query
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <SearchInput
          placeholder="Search objects"
          aria-label="Search objects"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onClear={() => setSearchQuery('')}
          size="sm"
        />
      </div>
      {hasError ? (
        <div {...stylex.props(styles.error)}>
          <div>Failed to load schema</div>
          {errorMessage && (
            <div {...stylex.props(styles.errorMessageBlock)}>{errorMessage}</div>
          )}
          <div {...stylex.props(styles.retryHint)}>Use the refresh button above to retry</div>
        </div>
      ) : isLoading ? (
        <div {...stylex.props(styles.centered)}>
          Loading...
        </div>
      ) : (
        <ObjectTree
          tables={tablesList}
          views={viewsList}
          materializedViews={materializedViewsData}
          functions={functionsData}
          procedures={proceduresData}
          searchQuery={searchQuery}
          selectedObject={selectedObject}
          onObjectSelect={onObjectSelect}
          onObjectDoubleClick={onObjectDoubleClick}
          onViewSchema={onViewSchema}
          onGenerateSQL={onGenerateSQL}
          schema={selectedSchema || ''}
        />
      )}
    </div>
  )
}
