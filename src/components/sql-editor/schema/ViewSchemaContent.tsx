import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './ViewSchemaContent.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useColumns, useTableInfo } from '../../../hooks/useQuery'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { ScrollArea } from '../../ui/scroll-area'
import { InfoItem, formatBytes, formatRowCount, getKindLabel, SQLDefinition, ColumnsTable } from './shared'
import { generateObjectSelect } from '@/lib/sql/generate'

const styles = stylex.create({
  scrollArea: { height: '100%' },
  content: { padding: '1rem' },
  row: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  viewH1: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  wideField: { gridColumn: { default: 'span 2 / span 2', '@media (width >= 48rem)': 'span 4 / span 4' } },
  secondaryText: { color: 'var(--color-gray-500)' },
})

interface ViewSchemaContentProps {
  target: DatabaseTarget
  schema: string
  view: string
  objectType: 'view' | 'materialized_view'
  onNewQuery?: (content?: string) => void
}

export function ViewSchemaContent({ target, schema, view, objectType, onNewQuery }: ViewSchemaContentProps) {
  const { data: columns, isLoading: columnsLoading } = useColumns(target, schema, view)
  const { data: tableInfo, isLoading: tableInfoLoading } = useTableInfo(target, schema, view)

  const handleNewQuery = () => {
    onNewQuery?.(generateObjectSelect(schema, view))
  }

  const isMaterializedView = objectType === 'materialized_view'
  const kind = tableInfo?.kind || objectType

  return (
    <ScrollArea xstyle={styles.scrollArea}>
      <div className={cn(styles.content, selectors.content)}>
        <div {...stylex.props(styles.row)}>
          <h1 {...stylex.props(styles.viewH1)}>{view}</h1>
          <Badge variant="secondary">{schema}</Badge>
          <Badge variant="muted">{getKindLabel(kind)}</Badge>
          <Button variant="outline" size="xs" onClick={handleNewQuery}>
            New Query
          </Button>
        </div>

        <section>
          {tableInfoLoading ? (
            <div {...stylex.props(styles.hint)}>Loading...</div>
          ) : tableInfo ? (
            <div {...stylex.props(shared.schemaDetails)}>
              <InfoItem label="Owner" value={tableInfo.owner} />
              {isMaterializedView && (
                <>
                  <InfoItem label="Rows (est.)" value={formatRowCount(tableInfo.rowCount)} />
                  <InfoItem label="Total Size" value={formatBytes(tableInfo.totalSize)} />
                  <InfoItem label="Table Size" value={formatBytes(tableInfo.tableSize)} />
                  <InfoItem label="Index Size" value={formatBytes(tableInfo.indexSize)} />
                </>
              )}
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

        <section>
          <ColumnsTable columns={columns} isLoading={columnsLoading} />
        </section>

        {tableInfo?.definition && (
          <SQLDefinition sql={tableInfo.definition} />
        )}
      </div>
    </ScrollArea>
  )
}
