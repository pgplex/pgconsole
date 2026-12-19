import { databaseKey, type DatabaseTarget } from '@/lib/database-target'
import { useEffect } from 'react'
import { useQueryClient, type Query } from '@tanstack/react-query'
import { useSchemas } from './useQuery'
import { schemaStore } from '../lib/schema-store'

export function useSchemaStoreSync(target: DatabaseTarget, selectedSchema: string | null) {
  const queryClient = useQueryClient()

  // Clear the singleton autocomplete store before syncing the new target.
  useEffect(() => {
    schemaStore.setTarget(target)
  }, [target])

  // Sync selected schema
  useEffect(() => {
    if (selectedSchema) {
      schemaStore.setSelectedSchema(selectedSchema)
    }
  }, [selectedSchema])

  // Fetch and sync schemas
  const { data: schemas } = useSchemas(target)

  useEffect(() => {
    if (!schemas) return
    schemaStore.setSchemas(schemas)
    const key = databaseKey(target)
    const cache = queryClient.getQueryCache()

    function sync(query: Query) {
      const [scope, kind, db, schema, table] = query.queryKey as string[]
      if (scope !== 'query' || db !== key || query.state.status !== 'success') return
      const data = query.state.data
      switch (kind) {
        case 'tables': {
          const tables = data as Parameters<typeof schemaStore.setTables>[1]
          schemaStore.setTables(schema, tables)
          if (tables.length > 0) schemaStore.setLoaded(true)
          break
        }
        case 'functions':
        case 'procedures':
          schemaStore.setFunctions(schema, data as Parameters<typeof schemaStore.setFunctions>[1],
            kind === 'functions' ? 'function' : 'procedure')
          break
        case 'columns':
          schemaStore.setColumns(schema, table, data as Parameters<typeof schemaStore.setColumns>[2])
          break
      }
    }

    // Rehydrate from prior visits. Let the sidebar hooks own fetching and their query functions.
    cache.getAll().forEach(sync)
    return cache.subscribe(event => {
      if (event.type === 'updated') sync(event.query)
    })
  }, [schemas, target, queryClient])
}
