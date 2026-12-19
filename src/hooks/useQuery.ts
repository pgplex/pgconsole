import { databaseKey, type DatabaseTarget } from '@/lib/database-target';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { queryClient, connectionClient, aiClient } from '../lib/connect-client';
import { AUDIT_LOG_FETCH_LIMIT, LIVE_QUERY_REFETCH_INTERVAL_MS } from '../lib/constants';
import { migrateAISettings } from '@/lib/ai/settings';
import { migrateWorkspaces } from '../components/sql-editor/hooks/editor-storage';
import type { ColumnMetadata } from '../components/sql-editor/hooks/useEditorTabs';

// Query keys
export const queryKeys = {
  all: ['query'] as const,
  schemas: (target: DatabaseTarget) => [...queryKeys.all, 'schemas', databaseKey(target)] as const,
  tables: (target: DatabaseTarget, schema: string) => [...queryKeys.all, 'tables', databaseKey(target), schema] as const,
  columns: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'columns', databaseKey(target), schema, table] as const,
  tableInfo: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'tableInfo', databaseKey(target), schema, table] as const,
  indexes: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'indexes', databaseKey(target), schema, table] as const,
  constraints: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'constraints', databaseKey(target), schema, table] as const,
  triggers: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'triggers', databaseKey(target), schema, table] as const,
  policies: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'policies', databaseKey(target), schema, table] as const,
  grants: (target: DatabaseTarget, schema: string, table: string) => [...queryKeys.all, 'grants', databaseKey(target), schema, table] as const,
  materializedViews: (target: DatabaseTarget, schema: string) => [...queryKeys.all, 'materializedViews', databaseKey(target), schema] as const,
  functions: (target: DatabaseTarget, schema: string) => [...queryKeys.all, 'functions', databaseKey(target), schema] as const,
  procedures: (target: DatabaseTarget, schema: string) => [...queryKeys.all, 'procedures', databaseKey(target), schema] as const,
  functionInfo: (target: DatabaseTarget, schema: string, name: string, args?: string) => [...queryKeys.all, 'functionInfo', databaseKey(target), schema, name, args] as const,
  functionDependencies: (target: DatabaseTarget, schema: string, name: string, args?: string) => [...queryKeys.all, 'functionDependencies', databaseKey(target), schema, name, args] as const,
  processes: (target: DatabaseTarget) => [...queryKeys.all, 'processes', databaseKey(target)] as const,
  auditLog: (connectionId: string) => [...queryKeys.all, 'auditLog', connectionId] as const,
  systemAuditLog: () => [...queryKeys.all, 'systemAuditLog'] as const,
};

export function invalidateSchemaQueries(qc: QueryClient, target: DatabaseTarget) {
  const key = databaseKey(target)
  qc.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] === 'query' && queryKey[1] !== 'processes' &&
      queryKey[1] !== 'auditLog' && queryKey[2] === key,
  })
}

export const connectionKeys = {
  all: ['connections'] as const,
  list: () => [...connectionKeys.all, 'list'] as const,
  detail: (id: string) => [...connectionKeys.all, 'detail', id] as const,
};

export function useDatabases(connectionId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...connectionKeys.all, 'databases', connectionId],
    queryFn: async () => (await connectionClient.listDatabases({ connectionId })).databases,
    enabled: enabled && !!connectionId,
    staleTime: 30_000,
  })
}

// Get schemas for a connection
export function useSchemas(target: DatabaseTarget, enabled = true) {
  return useQuery({
    queryKey: queryKeys.schemas(target),
    queryFn: async () => {
      const response = await queryClient.getSchemas(target);
      return response.schemas;
    },
    enabled: enabled && !!target.connectionId && !!target.database,
  });
}

// Get tables for a schema
export function useTables(target: DatabaseTarget, schema: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.tables(target, schema),
    queryFn: async () => {
      const response = await queryClient.getTables({ ...target, schema });
      return response.tables;
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema,
  });
}

// Get columns for a table
export function useColumns(target: DatabaseTarget, schema: string, table: string) {
  return useQuery({
    queryKey: queryKeys.columns(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getColumns({ ...target, schema, table });
      return response.columns;
    },
    enabled: !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get table metadata (owner, size, encoding, collation, etc.)
export function useTableInfo(target: DatabaseTarget, schema: string, table: string) {
  return useQuery({
    queryKey: queryKeys.tableInfo(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getTableInfo({ ...target, schema, table });
      return response.metadata;
    },
    enabled: !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get indexes for a table
export function useIndexes(target: DatabaseTarget, schema: string, table: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.indexes(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getIndexes({ ...target, schema, table });
      return response.indexes;
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get constraints for a table (includes reverse FKs in referencedBy)
export function useConstraints(target: DatabaseTarget, schema: string, table: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.constraints(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getConstraints({ ...target, schema, table });
      return { constraints: response.constraints, referencedBy: response.referencedBy };
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get triggers for a table
export function useTriggers(target: DatabaseTarget, schema: string, table: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.triggers(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getTriggers({ ...target, schema, table });
      return response.triggers;
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get policies for a table
export function usePolicies(target: DatabaseTarget, schema: string, table: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.policies(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getPolicies({ ...target, schema, table });
      return response.policies;
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get grants for a table
export function useGrants(target: DatabaseTarget, schema: string, table: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.grants(target, schema, table),
    queryFn: async () => {
      const response = await queryClient.getGrants({ ...target, schema, table });
      return response.grants;
    },
    enabled: enabled && !!target.connectionId && !!target.database && !!schema && !!table,
  });
}

// Get materialized views for a schema
export function useMaterializedViews(target: DatabaseTarget, schema: string) {
  return useQuery({
    queryKey: queryKeys.materializedViews(target, schema),
    queryFn: async () => {
      const response = await queryClient.getMaterializedViews({ ...target, schema });
      return response.materializedViews;
    },
    enabled: !!target.connectionId && !!target.database && !!schema,
  });
}

// Get functions for a schema
export function useFunctions(target: DatabaseTarget, schema: string) {
  return useQuery({
    queryKey: queryKeys.functions(target, schema),
    queryFn: async () => {
      const response = await queryClient.getFunctions({ ...target, schema });
      return response.functions;
    },
    enabled: !!target.connectionId && !!target.database && !!schema,
  });
}

// Get procedures for a schema
export function useProcedures(target: DatabaseTarget, schema: string) {
  return useQuery({
    queryKey: queryKeys.procedures(target, schema),
    queryFn: async () => {
      const response = await queryClient.getProcedures({ ...target, schema });
      return response.procedures;
    },
    enabled: !!target.connectionId && !!target.database && !!schema,
  });
}

// Get function/procedure info (detailed metadata + definition)
export function useFunctionInfo(target: DatabaseTarget, schema: string, name: string, args?: string) {
  return useQuery({
    queryKey: queryKeys.functionInfo(target, schema, name, args),
    queryFn: async () => {
      const response = await queryClient.getFunctionInfo({ ...target, schema, name, arguments: args });
      return response.metadata;
    },
    enabled: !!target.connectionId && !!target.database && !!schema && !!name,
  });
}

// Get function/procedure dependencies
export function useFunctionDependencies(target: DatabaseTarget, schema: string, name: string, args?: string) {
  return useQuery({
    queryKey: queryKeys.functionDependencies(target, schema, name, args),
    queryFn: async () => {
      const response = await queryClient.getFunctionDependencies({ ...target, schema, name, arguments: args });
      return response.dependencies;
    },
    enabled: !!target.connectionId && !!target.database && !!schema && !!name,
  });
}

// Execute SQL (streaming - first message has PID, last has results)
export function useExecuteSQL() {
  return useMutation({
    mutationFn: async ({
      target,
      sql,
      queryId,
      searchPath,
      signal,
      onPid,
    }: {
      target: DatabaseTarget
      sql: string
      queryId?: string
      searchPath?: string  // PostgreSQL search_path (e.g., "myschema, public")
      signal?: AbortSignal
      onPid?: (pid: number) => void
    }) => {
      let lastResponse: {
        columns: ColumnMetadata[]
        rows: Record<string, unknown>[]
        rowCount: number
        executionTime: number
        error: string
        backendPid: number
      } | null = null;

      // Iterate over the stream
      for await (const response of queryClient.executeSQL({ ...target, sql, queryId, searchPath }, { signal })) {
        // First message contains just the PID
        if (response.backendPid && onPid && response.columns.length === 0 && !response.error) {
          onPid(response.backendPid);
        }

        // Map the response
        const mappedRows = response.rows.map(row => {
          const obj: Record<string, unknown> = {};
          response.columns.forEach((col, i) => {
            obj[col.name] = row.values[i];
          });
          return obj;
        });

        lastResponse = {
          columns: response.columns.map(col => ({
            name: col.name,
            type: col.type,
            tableName: col.tableName,
            schemaName: col.schemaName,
            isPrimaryKey: col.isPrimaryKey,
            isNullable: col.isNullable,
            hasDefault: col.hasDefault,
          })),
          rows: mappedRows,
          rowCount: response.rowCount,
          executionTime: response.executionTimeMs,
          error: response.error,
          backendPid: response.backendPid,
        };
      }

      if (!lastResponse) {
        throw new Error('No response received from server');
      }

      return lastResponse;
    },
  });
}

// Cancel a running query
export function useCancelQuery() {
  return useMutation({
    mutationFn: async ({ target, queryId }: { target: DatabaseTarget; queryId: string }) => {
      const response = await queryClient.cancelQuery({ ...target, queryId });
      return {
        cancelled: response.cancelled,
        error: response.error,
      };
    },
  });
}

// List connections from config
export function useConnections() {
  return useQuery({
    queryKey: connectionKeys.list(),
    queryFn: async () => {
      const response = await connectionClient.listConnections({});
      // Resolve legacy storage against configured defaults before any editor mounts.
      migrateWorkspaces(response.connections);
      migrateAISettings(response.connections);
      return response.connections;
    },
  });
}

// Get active processes for a connection
export function useActiveProcesses(target: DatabaseTarget, enabled = true) {
  return useQuery({
    queryKey: queryKeys.processes(target),
    queryFn: async () => {
      const response = await queryClient.getActiveSessions(target);
      if (response.error) throw new Error(response.error);
      return response.sessions;
    },
    enabled: enabled && !!target.connectionId && !!target.database,
    refetchInterval: LIVE_QUERY_REFETCH_INTERVAL_MS,
  });
}

// Terminate a process
export function useTerminateProcess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ target, pid }: { target: DatabaseTarget; pid: number }) => {
      const response = await queryClient.terminateSession({ ...target, pid });
      if (response.error) throw new Error(response.error);
      return response.success;
    },
    onSuccess: (_, { target }) => {
      qc.invalidateQueries({ queryKey: queryKeys.processes(target) });
    },
  });
}

export function useAuditLogEntries(connectionId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.auditLog(connectionId),
    queryFn: async () => {
      const response = await queryClient.getAuditLogEntries({ connectionId, limit: AUDIT_LOG_FETCH_LIMIT });
      return response.entries;
    },
    enabled: enabled && !!connectionId,
    refetchInterval: LIVE_QUERY_REFETCH_INTERVAL_MS,
  });
}

// System-level audit entries (auth.login / auth.logout). Owner-gated server-side, so
// only enable the query for instance owners.
export function useSystemAuditLogEntries(enabled = true) {
  return useQuery({
    queryKey: queryKeys.systemAuditLog(),
    queryFn: async () => {
      const response = await queryClient.getSystemAuditLogEntries({ limit: AUDIT_LOG_FETCH_LIMIT });
      return response.entries;
    },
    enabled,
    refetchInterval: LIVE_QUERY_REFETCH_INTERVAL_MS,
  });
}

// Refresh AI schema cache
export function useRefreshSchemaCache() {
  return useMutation({
    mutationFn: async ({ target, schemas }: { target: DatabaseTarget; schemas?: string[] }) => {
      const response = await aiClient.refreshSchemaCache({
        ...target,
        schemas: schemas || [],
      });
      if (response.error) throw new Error(response.error);
      return response.success;
    },
  });
}

// Test connection health (returns success/error/latency)
export function useConnectionHealth(connectionId: string, enabled = true) {
  return useQuery({
    queryKey: [...connectionKeys.all, 'health', connectionId],
    queryFn: async () => {
      const response = await connectionClient.testConnection({ id: connectionId });
      return {
        success: response.success,
        error: response.error,
        latencyMs: response.latencyMs,
      };
    },
    enabled: enabled && !!connectionId,
    staleTime: 60000, // Cache for 60 seconds
    retry: 1, // Only retry once on failure
  });
}
