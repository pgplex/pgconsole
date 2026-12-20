import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './ViewSchemaContent.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useColumns, useTableInfo } from '../../../hooks/useQuery'
import { SquareTerminal } from 'lucide-react'
import { Button } from '../../ui/button'
import { ScrollArea } from '../../ui/scroll-area'
import { InfoItem, formatBytes, formatRowCount, SchemaHeader, SQLDefinition, ColumnsTable } from './shared'
import { generateObjectSelect } from '@/lib/sql/generate'

const styles = stylex.create({
  scrollArea: { height: '100%', containerType: 'inline-size' },
  content: { padding: 'clamp(1rem, 3cqi, 1.5rem)' },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  wideField: { gridColumn: '1 / -1' },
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
        <SchemaHeader name={view} schema={schema} kind={kind}>
          <Button size="sm" onClick={handleNewQuery}>
            <SquareTerminal /> New query
          </Button>
        </SchemaHeader>

        <section>
          {tableInfoLoading ? (
            <div {...stylex.props(styles.hint)}>Loading...</div>
          ) : tableInfo ? (
            <div {...stylex.props(shared.schemaDetails)}>
              <InfoItem label="Owner" value={tableInfo.owner} />
              {isMaterializedView && (
                <>
                  <InfoItem label="Rows (est.)" value={formatRowCount(tableInfo.rowCount)} />
                  <InfoItem label="Total size" value={formatBytes(tableInfo.totalSize)} />
                  <InfoItem label="Table size" value={formatBytes(tableInfo.tableSize)} />
                  <InfoItem label="Index size" value={formatBytes(tableInfo.indexSize)} />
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
