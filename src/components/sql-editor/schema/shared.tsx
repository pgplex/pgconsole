import * as stylex from '@stylexjs/stylex'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Badge } from '../../ui/badge'
import { EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { pgHighlight } from '../pg-highlight'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../ui/table'

const styles = stylex.create({
  heading: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  identity: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginRight: 'auto', minWidth: 0 },
  title: { fontSize: 'var(--text-title)', lineHeight: '1.75rem', letterSpacing: '-0.02em', fontWeight: 650, overflowWrap: 'anywhere' },
  schema: { fontWeight: 450, color: 'var(--muted-foreground)' },
  actions: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' },
  secondaryText: { color: 'var(--muted-foreground)', fontSize: 'var(--text-caption)', marginBottom: '0.25rem' },
  value: { fontWeight: 550, fontVariantNumeric: 'tabular-nums' },
  identifier: { fontFamily: 'var(--font-mono)', fontSize: 'var(--text-caption)' },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  subtleText: { color: 'var(--color-gray-600)' },
  disabledTrigger: { opacity: 0.5 },
  tableCell: {
    color: 'var(--color-gray-600)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    maxWidth: '20rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  surface: {
    backgroundColor: 'var(--color-gray-50)',
    borderRadius: 'var(--radius-panel)',
    overflow: 'hidden',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
})

interface SchemaHeaderProps {
  name: string
  schema: string
  kind: string
  children?: ReactNode
}

export function SchemaHeader({ name, schema, kind, children }: SchemaHeaderProps) {
  return (
    <div {...stylex.props(styles.heading)}>
      <div {...stylex.props(styles.identity)}>
        <h1 {...stylex.props(styles.title)}>
          <span {...stylex.props(styles.schema)}>{schema}.</span><wbr />{name}
        </h1>
        <Badge variant="secondary">{getKindLabel(kind)}</Badge>
      </div>
      {children && <div {...stylex.props(styles.actions)}>{children}</div>}
    </div>
  )
}

export function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div {...stylex.props(styles.secondaryText)}>{label}</div>
      <div {...stylex.props(styles.value)}>{value || '—'}</div>
    </div>
  )
}

export function formatBytes(bytes: bigint | number): string {
  const n = Number(bytes)
  if (n === 0) return '0 B'
  const i = Math.floor(Math.log(n) / Math.log(1024))
  return (n / Math.pow(1024, i)).toFixed(1) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}

export function formatRowCount(count: bigint | number): string {
  const n = Number(count)
  if (n < 0) return '—'
  if (n < 1000) return n.toString()
  if (n < 1e6) return (n / 1000).toFixed(1) + 'K'
  if (n < 1e9) return (n / 1e6).toFixed(1) + 'M'
  return (n / 1e9).toFixed(1) + 'B'
}

export function getKindLabel(kind: string | undefined): string {
  switch (kind) {
    case 'table': return 'Table'
    case 'partitioned_table': return 'Partitioned Table'
    case 'view': return 'View'
    case 'materialized_view': return 'Materialized View'
    case 'function': return 'Function'
    case 'procedure': return 'Procedure'
    default: return 'Object'
  }
}

interface Column {
  name: string
  type: string
  nullable: boolean
}

interface ColumnsTableProps {
  columns: Column[] | undefined
  isLoading: boolean
}

export function ColumnsTable({ columns, isLoading }: ColumnsTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!columns || columns.length === 0) {
    return <div {...stylex.props(styles.hint)}>No columns</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Nullable</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {columns.map((col) => (
          <TableRow key={col.name}>
            <TableCell xstyle={styles.identifier}>{col.name}</TableCell>
            <TableCell xstyle={[styles.identifier, styles.subtleText]}>{col.type}</TableCell>
            <TableCell>{col.nullable ? 'Yes' : 'No'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface Index {
  name: string
  isUnique: boolean
  isPrimary: boolean
  method: string
  columns: string[]
}

interface IndexesTableProps {
  indexes: Index[] | undefined
  isLoading: boolean
}

export function IndexesTable({ indexes, isLoading }: IndexesTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!indexes || indexes.length === 0) {
    return <div {...stylex.props(styles.hint)}>No indexes</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Columns</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Method</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {indexes.map((idx) => (
          <TableRow key={idx.name}>
            <TableCell>{idx.name}</TableCell>
            <TableCell xstyle={styles.subtleText}>{idx.columns.join(', ')}</TableCell>
            <TableCell>{idx.isPrimary ? 'Primary' : idx.isUnique ? 'Unique' : '-'}</TableCell>
            <TableCell xstyle={styles.subtleText}>{idx.method}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface Constraint {
  name: string
  type: string
  columns: string[]
  definition: string
  refTable: string
  refColumns: string[]
}

interface ConstraintsTableProps {
  constraints: Constraint[] | undefined
  isLoading: boolean
}

export function ConstraintsTable({ constraints, isLoading }: ConstraintsTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!constraints || constraints.length === 0) {
    return <div {...stylex.props(styles.hint)}>No constraints</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Columns</TableHead>
          <TableHead>References</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {constraints.map((con) => (
          <TableRow key={con.name}>
            <TableCell>{con.name}</TableCell>
            <TableCell>{con.type}</TableCell>
            <TableCell xstyle={styles.subtleText}>
              {con.type === 'CHECK' ? con.definition : con.columns.join(', ')}
            </TableCell>
            <TableCell xstyle={styles.subtleText}>
              {con.refTable ? `${con.refTable} (${con.refColumns.join(', ')})` : '-'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface Trigger {
  name: string
  timing: string
  event: string
  level: string
  function: string
  enabled: boolean
}

interface TriggersTableProps {
  triggers: Trigger[] | undefined
  isLoading: boolean
}

export function TriggersTable({ triggers, isLoading }: TriggersTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!triggers || triggers.length === 0) {
    return <div {...stylex.props(styles.hint)}>No triggers</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Timing</TableHead>
          <TableHead>Event</TableHead>
          <TableHead>Level</TableHead>
          <TableHead>Function</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {triggers.map((trg) => (
          <TableRow key={trg.name} xstyle={trg.enabled ? undefined : styles.disabledTrigger}>
            <TableCell>{trg.name}</TableCell>
            <TableCell>{trg.timing}</TableCell>
            <TableCell>{trg.event}</TableCell>
            <TableCell>{trg.level}</TableCell>
            <TableCell xstyle={styles.subtleText}>{trg.function}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface Policy {
  name: string
  command: string
  permissive: string
  roles: string[]
  usingExpr: string
  checkExpr: string
}

interface PoliciesTableProps {
  policies: Policy[] | undefined
  isLoading: boolean
}

export function PoliciesTable({ policies, isLoading }: PoliciesTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!policies || policies.length === 0) {
    return <div {...stylex.props(styles.hint)}>No policies</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Command</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Roles</TableHead>
          <TableHead>Expression</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {policies.map((pol) => (
          <TableRow key={pol.name}>
            <TableCell>{pol.name}</TableCell>
            <TableCell>{pol.command}</TableCell>
            <TableCell>{pol.permissive}</TableCell>
            <TableCell xstyle={styles.subtleText}>{pol.roles.join(', ')}</TableCell>
            <TableCell xstyle={styles.tableCell} title={pol.usingExpr || pol.checkExpr}>
              {pol.usingExpr || pol.checkExpr || '-'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

interface Grant {
  grantee: string
  privileges: string[]
  grantor: string
}

interface GrantsTableProps {
  grants: Grant[] | undefined
  isLoading: boolean
}

export function GrantsTable({ grants, isLoading }: GrantsTableProps) {
  if (isLoading) {
    return <div {...stylex.props(styles.hint)}>Loading...</div>
  }

  if (!grants || grants.length === 0) {
    return <div {...stylex.props(styles.hint)}>No grants</div>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Grantee</TableHead>
          <TableHead>Privileges</TableHead>
          <TableHead>Grantor</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {grants.map((grant) => (
          <TableRow key={`${grant.grantee}-${grant.grantor}`}>
            <TableCell>{grant.grantee}</TableCell>
            <TableCell xstyle={styles.subtleText}>{grant.privileges.join(', ')}</TableCell>
            <TableCell xstyle={styles.subtleText}>{grant.grantor}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export const editorTheme = (isEditing = false) => EditorView.theme({
  '&': { fontSize: '13px' },
  '.cm-content': { padding: '8px 12px' },
  '.cm-line': { padding: '0' },
  '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono)', lineHeight: '1.55' },
  '.cm-gutters': { backgroundColor: isEditing ? 'var(--background)' : 'var(--sidebar)', borderRight: '1px solid var(--border)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px', color: 'var(--muted-foreground)' },
})

export function useSqlModuleReady() {
  const [moduleReady, setModuleReady] = useState(false)
  useEffect(() => {
    import('@/lib/sql').then(({ ensureModuleLoaded }) => {
      ensureModuleLoaded().then(() => setModuleReady(true))
    })
  }, [])
  return moduleReady
}

export function SQLDefinition({ sql }: { sql: string }) {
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
        EditorView.contentAttributes.of({ 'aria-label': 'SQL definition', tabindex: '0' }),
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

  return <div ref={containerRef} {...stylex.props(styles.surface)} />
}
