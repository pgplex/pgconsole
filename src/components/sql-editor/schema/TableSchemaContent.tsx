import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './TableSchemaContent.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { Download, Upload } from 'lucide-react'
import { TableActionsContext } from '../table-actions'
import { useContext, useEffect, useMemo, useState } from 'react'
import { renderMermaid } from 'beautiful-mermaid'
import { useColumns, useConstraints, useGrants, useIndexes, usePolicies, useTableInfo, useTriggers } from '../../../hooks/useQuery'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { ScrollArea } from '../../ui/scroll-area'
import { Tabs, TabsList, TabsTab, TabsPanel } from '../../ui/tabs'
import { InfoItem, formatBytes, formatRowCount, getKindLabel, ColumnsTable, IndexesTable, ConstraintsTable, TriggersTable, PoliciesTable, GrantsTable } from './shared'
import { generateObjectSelect } from '@/lib/sql/generate'

const styles = stylex.create({
  scrollArea: { height: '100%' },
  content: { padding: '1rem' },
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' },
  tableH1: { wordBreak: 'break-all', fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  wideField: { gridColumn: { default: 'span 2 / span 2', '@media (width >= 48rem)': 'span 4 / span 4' } },
  secondaryText: { color: 'var(--color-gray-500)' },
  entityDiagramH3: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 600,
    color: 'var(--foreground)',
    marginBottom: '0.5rem',
  },
  details: {
    borderWidth: '1px',
    borderRadius: '0',
    padding: '1rem',
    display: 'flex',
    justifyContent: 'center',
  },
  fill: { flex: '1 1 0%' },
  tabsPanel: { paddingTop: '1rem' },
})

interface TableSchemaContentProps {
  target: DatabaseTarget
  schema: string
  table: string
  onNewQuery?: (content?: string) => void
}

type TabValue = 'columns' | 'indexes' | 'constraints' | 'triggers' | 'policies' | 'grants'

export function TableSchemaContent({ target, schema, table, onNewQuery }: TableSchemaContentProps) {
  const { openImport, openExport } = useContext(TableActionsContext)
  const [visitedTabs, setVisitedTabs] = useState<Set<TabValue>>(new Set(['columns']))

  const handleTabChange = (value: TabValue) => {
    setVisitedTabs(prev => new Set(prev).add(value))
  }

  // Always load columns (default tab) and tableInfo (header)
  const { data: columns, isLoading: columnsLoading } = useColumns(target, schema, table)
  const { data: tableInfo, isLoading: tableInfoLoading } = useTableInfo(target, schema, table)

  // Lazy load other tabs (constraints always eager for ER diagram)
  const { data: indexes, isLoading: indexesLoading } = useIndexes(target, schema, table, visitedTabs.has('indexes'))
  const { data: constraintData, isLoading: constraintsLoading } = useConstraints(target, schema, table, true)
  const constraints = constraintData?.constraints
  const referencedBy = constraintData?.referencedBy
  const { data: triggers, isLoading: triggersLoading } = useTriggers(target, schema, table, visitedTabs.has('triggers'))
  const { data: policies, isLoading: policiesLoading } = usePolicies(target, schema, table, visitedTabs.has('policies'))
  const { data: grants, isLoading: grantsLoading } = useGrants(target, schema, table, visitedTabs.has('grants'))

  const handleNewQuery = () => {
    onNewQuery?.(generateObjectSelect(schema, table))
  }

  // Build ER diagram showing table structure and FK relationships
  const erDiagram = useMemo(() => {
    if (!columns) return null

    const fks = constraints?.filter((c) => c.type === 'FOREIGN KEY' && c.refTable) ?? []

    // Mermaid identifiers must be alphanumeric + underscore
    const sanitize = (s: string) => s.replace(/\[\]/g, '_arr').replace(/[^a-zA-Z0-9_]/g, '_')

    const fkColumnNames = new Set(fks.flatMap((fk) => fk.columns))
    const pkColumnNames = new Set(
      constraints?.filter((c) => c.type === 'PRIMARY KEY').flatMap((c) => c.columns) ?? []
    )

    const lines: string[] = ['erDiagram']
    const tableName = sanitize(table)

    // Current table with all columns
    lines.push(`  ${tableName} {`)
    for (const col of columns) {
      const markers: string[] = []
      if (pkColumnNames.has(col.name)) markers.push('PK')
      if (fkColumnNames.has(col.name)) markers.push('FK')
      lines.push(`    ${sanitize(col.type)} ${sanitize(col.name)}${markers.length ? ' ' + markers.join(',') : ''}`)
    }
    lines.push('  }')

    // Collect key columns for related tables (no extra RPC needed)
    // Map: sanitized table name -> array of { colName, marker }
    const relatedCols = new Map<string, Map<string, string>>()
    const addRelatedCol = (tbl: string, col: string, marker: string) => {
      if (!relatedCols.has(tbl)) relatedCols.set(tbl, new Map())
      const cols = relatedCols.get(tbl)!
      if (!cols.has(col)) cols.set(col, marker)
    }

    // Forward FK relationships (this table references other tables)
    for (const fk of fks) {
      const refRaw = fk.refTable.startsWith(schema + '.')
        ? fk.refTable.slice(schema.length + 1)
        : fk.refTable
      const refName = sanitize(refRaw)
      for (const col of fk.refColumns) addRelatedCol(refName, col, 'PK')
      lines.push(`  ${refName} ||--o{ ${tableName} : "${fk.name}"`)
    }

    // Reverse FK relationships (other tables reference this table)
    const reverseFks = referencedBy ?? []
    for (const fk of reverseFks) {
      const srcRaw = fk.refTable.startsWith(schema + '.')
        ? fk.refTable.slice(schema.length + 1)
        : fk.refTable
      const srcName = sanitize(srcRaw)
      for (const col of fk.columns) addRelatedCol(srcName, col, 'FK')
      lines.push(`  ${tableName} ||--o{ ${srcName} : "${fk.name}"`)
    }

    // Render related table entities with just their key columns
    for (const [tbl, cols] of relatedCols) {
      lines.push(`  ${tbl} {`)
      for (const [col, marker] of cols) {
        lines.push(`    _ ${sanitize(col)} ${marker}`)
      }
      lines.push('  }')
    }

    return lines.join('\n')
  }, [columns, constraints, referencedBy, table, schema])

  const [erSvg, setErSvg] = useState<string | null>(null)

  useEffect(() => {
    if (!erDiagram) return
    let cancelled = false
    const style = getComputedStyle(document.documentElement)
    const fg = style.getPropertyValue('--foreground').trim()
    const muted = style.getPropertyValue('--muted-foreground').trim()
    renderMermaid(erDiagram, { transparent: true, fg, muted })
      .then((svg) => { if (!cancelled) setErSvg(svg) })
      .catch(() => { if (!cancelled) setErSvg(null) })
    return () => { cancelled = true }
  }, [erDiagram])

  const kind = tableInfo?.kind || 'table'

  return (
    <ScrollArea xstyle={styles.scrollArea}>
      <div className={cn(styles.content, selectors.content)}>
        <div {...stylex.props(styles.row)}>
          <h1 {...stylex.props(styles.tableH1)}>{table}</h1>
          <Badge variant="secondary">{schema}</Badge>
          <Badge variant="muted">{getKindLabel(kind)}</Badge>
          <Button variant="outline" size="xs" onClick={handleNewQuery}>
            New Query
          </Button>
          {openImport && (kind === 'table' || kind === 'partitioned_table') && (
            <Button variant="outline" size="xs" onClick={event => openImport(schema, table, event.currentTarget)}>
              <Upload /> Import data…
            </Button>
          )}
          {openExport && (kind === 'table' || kind === 'partitioned_table') && (
            <Button variant="outline" size="xs" onClick={event => openExport(schema, table, event.currentTarget)}>
              <Download /> Export data…
            </Button>
          )}
        </div>

        <section>
          {tableInfoLoading ? (
            <div {...stylex.props(styles.hint)}>Loading...</div>
          ) : tableInfo ? (
            <div {...stylex.props(shared.schemaDetails)}>
              <InfoItem label="Owner" value={tableInfo.owner} />
              <InfoItem label="Rows (est.)" value={formatRowCount(tableInfo.rowCount)} />
              <InfoItem label="Total Size" value={formatBytes(tableInfo.totalSize)} />
              <InfoItem label="Table Size" value={formatBytes(tableInfo.tableSize)} />
              <InfoItem label="Index Size" value={formatBytes(tableInfo.indexSize)} />
              <InfoItem label="Encoding" value={tableInfo.encoding} />
              <InfoItem label="Collation" value={tableInfo.collation} />
              {tableInfo.comment && (
                <div {...stylex.props(styles.wideField)}>
                  <div {...stylex.props(styles.secondaryText)}>Comment</div>
                  <div>{tableInfo.comment}</div>
                </div>
              )}
            </div>
          ) : null}
        </section>

        {erDiagram && erSvg && (
          <section>
            <h3 {...stylex.props(styles.entityDiagramH3)}>Entity Diagram</h3>
            <div
              className={cn(styles.details, selectors.details)}
              dangerouslySetInnerHTML={{ __html: erSvg }}
            />
          </section>
        )}

        <Tabs defaultValue="columns" xstyle={styles.fill} onValueChange={(value) => handleTabChange(value as TabValue)}>
          <TabsList variant="underline">
            <TabsTab value="columns">Columns</TabsTab>
            <TabsTab value="indexes">Indexes</TabsTab>
            <TabsTab value="constraints">Constraints</TabsTab>
            <TabsTab value="triggers">Triggers</TabsTab>
            <TabsTab value="policies">Policies</TabsTab>
            <TabsTab value="grants">Grants</TabsTab>
          </TabsList>
          <TabsPanel value="columns" xstyle={styles.tabsPanel}>
            <ColumnsTable columns={columns} isLoading={columnsLoading} />
          </TabsPanel>
          <TabsPanel value="indexes" xstyle={styles.tabsPanel}>
            <IndexesTable indexes={indexes} isLoading={indexesLoading} />
          </TabsPanel>
          <TabsPanel value="constraints" xstyle={styles.tabsPanel}>
            <ConstraintsTable constraints={constraints} isLoading={constraintsLoading} />
          </TabsPanel>
          <TabsPanel value="triggers" xstyle={styles.tabsPanel}>
            <TriggersTable triggers={triggers} isLoading={triggersLoading} />
          </TabsPanel>
          <TabsPanel value="policies" xstyle={styles.tabsPanel}>
            <PoliciesTable policies={policies} isLoading={policiesLoading} />
          </TabsPanel>
          <TabsPanel value="grants" xstyle={styles.tabsPanel}>
            <GrantsTable grants={grants} isLoading={grantsLoading} />
          </TabsPanel>
        </Tabs>
      </div>
    </ScrollArea>
  )
}
