import { buildEditorSearchParams } from '@/lib/url'
import { DatabaseSelector } from './DatabaseSelector'
import type { useDatabases } from '@/hooks/useQuery'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, ScrollText } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { SearchInput } from '../ui/search-input'
import { SchemaSelector } from './SchemaSelector'
import { ObjectTree, type ObjectType } from './ObjectTree'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import { useMaterializedViews, useFunctions, useProcedures, useRefreshSchemaCache, invalidateSchemaQueries, connectionKeys } from '../../hooks/useQuery'
import type { SelectedObject } from './SQLEditorLayout'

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
  const navigate = useNavigate()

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
    <div className="h-full flex flex-col">
      <div className="px-2 pt-2 space-y-2">
        {databases?.data && <DatabaseSelector target={target} databases={databases.data} />}
        {databases?.error && <p role="alert" className="text-xs text-destructive">{databases.error.message}</p>}
        <div className="flex gap-1 items-center">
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
                  className="shrink-0"
                  aria-label="Refresh"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                >
                  <RefreshCw className={`h-2 w-2 ${isRefreshing ? 'animate-spin' : ''}`} />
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
                    className="shrink-0 font-mono font-semibold"
                    onClick={() => onNewQuery()}
                  >
                    SQL
                  </Button>
                }
              />
              <TooltipContent side="bottom">
                New Query
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <SearchInput
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onClear={() => setSearchQuery('')}
          size="sm"
        />
      </div>
      {hasError ? (
        <div className="flex-1 flex flex-col items-center justify-center text-red-500 text-sm px-4 text-center gap-2">
          <div>Failed to load schema</div>
          {errorMessage && (
            <div className="text-xs text-gray-600 max-w-full break-words">{errorMessage}</div>
          )}
          <div className="text-xs text-gray-500">Use the refresh button above to retry</div>
        </div>
      ) : isLoading ? (
        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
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
      <div className="flex items-center justify-between border-t border-gray-200 px-2 py-1.5">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Audit Log"
                onClick={() => navigate(`/audit-log?${buildEditorSearchParams(databases ? target : { connectionId: target.connectionId })}`)}
              >
                <ScrollText className="h-4 w-4" />
              </Button>
            }
          />
          <TooltipContent side="top">
            Audit Log
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="text-xs text-gray-400 outline-none cursor-default rounded focus-visible:ring-2 focus-visible:ring-ring"
              >
                v{__APP_VERSION__}
              </button>
            }
          />
          <TooltipContent side="top">
            Git commit {__GIT_COMMIT__}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
