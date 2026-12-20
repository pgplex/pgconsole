import * as stylex from '@stylexjs/stylex'
import selectors from './ContextPanel.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState } from 'react'
import { Expand, KeyRound, Table2, Hash, Type, CalendarClock, Braces, ToggleLeft } from 'lucide-react'
import { useColumns, useFunctionInfo } from '../../hooks/useQuery'
import { ScrollArea } from '../ui/scroll-area'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipPopup, TooltipProvider } from '../ui/tooltip'
import { SQLDefinition } from './schema/shared'
import { FunctionDefinitionModal } from './FunctionDefinitionModal'
import { FunctionArgumentList } from './FunctionArgumentForm'
import { parseFunctionArguments } from '@/lib/sql/parse-function-args'
import type { SelectedObject } from './SQLEditorLayout'
import type { ObjectType } from './ObjectTree'
import type { ColumnInfo } from '@/gen/query_pb'

const styles = stylex.create({
  childrenBlock: {
    height: '3.25rem',
    flexShrink: 0,
    paddingInline: '1rem',
    display: 'flex',
    alignItems: 'center',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  messageBlock: {
    padding: '0.75rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-500)',
  },
  summary: { minWidth: '160px' },
  medium: { fontWeight: 500 },
  text: { color: 'var(--color-gray-600)' },
  stat: { display: 'flex', justifyContent: 'space-between', gap: '1rem' },
  strongText: { color: 'var(--color-gray-900)' },
  defaultValueText: { color: 'var(--color-gray-900)', fontFamily: 'var(--font-mono)', fontSize: '10px' },
  commentBlock: {
    paddingTop: '0.25rem',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    color: 'var(--color-gray-600)',
    fontSize: '11px',
  },
  column: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-gray-500)',
    padding: '1rem',
  },
  table2: { width: '2rem', height: '2rem', marginBottom: '0.5rem', opacity: 0.5 },
  selectAnObjectFromP: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', textAlign: 'center' },
  column2: { flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: '0' },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  row2: { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: '0' },
  nameText: {
    fontWeight: 500,
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  schemaBadge: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', flexShrink: 0 },
  button: { flexShrink: 0, marginLeft: '0.5rem' },
  expand: { width: '0.875rem', height: '0.875rem' },
  fill: { flex: '1 1 0%' },
  details: { padding: '0.5rem' },
  argumentsBlock: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontWeight: 500,
    color: 'var(--color-gray-500)',
    marginBottom: '0.375rem',
  },
  row3: { display: 'flex', alignItems: 'center', gap: '0.375rem', width: '100%' },
  nameButton: {
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textDecorationLine: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'underline' },
    },
  },
  caption: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  section: { padding: '0.5rem' },
  tooltipTrigger: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: '0.5rem',
    paddingBlock: '0.4375rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    width: '100%',
    textAlign: 'left',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  label: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  columnIcon: { flexShrink: 0, color: 'var(--muted-foreground)' },
  keyRound: { width: '0.875rem', height: '0.875rem', color: 'var(--foreground)', flexShrink: 0 },
  typeText: {
    fontFamily: 'var(--font-mono)',
    maxWidth: '48%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
    marginLeft: '0.5rem',
    flexShrink: 0,
  },
  required: { color: 'var(--muted-foreground)', marginLeft: '0.25rem' },
})

interface ContextPanelProps {
  target: DatabaseTarget
  selectedObject: SelectedObject | null
  onViewSchema?: (schema: string, name: string, objectType: ObjectType, args?: string) => void
}

function ContextPanelHeader({ children }: { children: React.ReactNode }) {
  return (
    <div {...stylex.props(styles.childrenBlock)}>
      {children}
    </div>
  )
}

function LoadingState({ message }: { message: string }) {
  return <div {...stylex.props(styles.messageBlock)}>{message}</div>
}

function EmptyState({ message }: { message: string }) {
  return <div {...stylex.props(styles.messageBlock)}>{message}</div>
}

function ColumnIcon({ col }: { col: ColumnInfo }) {
  if (col.isPrimaryKey) return <KeyRound aria-label="Primary key" {...stylex.props(styles.keyRound)} />
  const Icon = /json|\[\]/.test(col.type) ? Braces
    : /^(date|time|interval)/.test(col.type) ? CalendarClock
    : /^(int|float|numeric|decimal|serial|bigint|smallint)/.test(col.type) ? Hash
    : col.type.startsWith('bool') ? ToggleLeft : Type
  return <Icon size={14} aria-hidden="true" {...stylex.props(styles.columnIcon)} />
}

function ColumnTooltipContent({ col }: { col: ColumnInfo }) {
  return (
    <div className={cn(styles.summary, selectors.summary)}>
      <div {...stylex.props(styles.medium)}>{col.name}</div>
      <div className={cn(styles.text, selectors.text)}>
        <div {...stylex.props(styles.stat)}>
          <span>Type:</span>
          <span {...stylex.props(styles.strongText)}>{col.type}</span>
        </div>
        <div {...stylex.props(styles.stat)}>
          <span>Nullable:</span>
          <span {...stylex.props(styles.strongText)}>{col.nullable ? 'Yes' : 'No'}</span>
        </div>
        {col.isPrimaryKey && (
          <div {...stylex.props(styles.stat)}>
            <span>Primary Key:</span>
            <span {...stylex.props(styles.strongText)}>Yes</span>
          </div>
        )}
        {col.defaultValue && (
          <div {...stylex.props(styles.stat)}>
            <span>Default:</span>
            <span {...stylex.props(styles.defaultValueText)}>{col.defaultValue}</span>
          </div>
        )}
      </div>
      {col.comment && (
        <div {...stylex.props(styles.commentBlock)}>
          {col.comment}
        </div>
      )}
    </div>
  )
}

export function ContextPanel({ target, selectedObject, onViewSchema }: ContextPanelProps) {
  const [showDefinitionModal, setShowDefinitionModal] = useState(false)

  const isFunction = selectedObject?.type === 'function' || selectedObject?.type === 'procedure'
  const isTableLike = selectedObject?.type === 'table' || selectedObject?.type === 'view' || selectedObject?.type === 'materialized_view'

  const { data: columns, isLoading: columnsLoading } = useColumns(
    target,
    isTableLike ? selectedObject?.schema ?? '' : '',
    isTableLike ? selectedObject?.name ?? '' : ''
  )

  const { data: functionInfo, isLoading: functionLoading } = useFunctionInfo(
    target,
    selectedObject?.schema ?? '',
    isFunction ? selectedObject?.name ?? '' : '',
    selectedObject?.arguments
  )

  if (!selectedObject) {
    return (
      <div {...stylex.props(styles.column)}>
        <Table2 {...stylex.props(styles.table2)} />
        <p {...stylex.props(styles.selectAnObjectFromP)}>Select an object from the sidebar</p>
      </div>
    )
  }

  if (isFunction) {
    const parsedArgs = functionInfo?.arguments
      ? parseFunctionArguments(functionInfo.arguments)
      : []

    return (
      <div {...stylex.props(styles.column2)}>
        <ContextPanelHeader>
          <div {...stylex.props(styles.row)}>
            <div {...stylex.props(styles.row2)}>
              <span {...stylex.props(styles.nameText)}>{selectedObject.name}</span>
              <Badge variant="muted" xstyle={styles.schemaBadge}>{selectedObject.schema}</Badge>
            </div>
            <Button
              variant="ghost"
              size="xs"
              xstyle={styles.button}
              aria-label="Expand definition"
              onClick={() => setShowDefinitionModal(true)}
              disabled={!functionInfo?.definition}
            >
              <Expand {...stylex.props(styles.expand)} />
            </Button>
          </div>
        </ContextPanelHeader>
        <ScrollArea xstyle={styles.fill}>
          {functionLoading ? (
            <LoadingState message="Loading..." />
          ) : (
            <div className={cn(styles.details, selectors.details)}>
              {parsedArgs.length > 0 && (
                <div>
                  <div {...stylex.props(styles.argumentsBlock)}>Arguments</div>
                  <FunctionArgumentList arguments={parsedArgs} />
                </div>
              )}
              {functionInfo?.definition && (
                <div>
                  <div {...stylex.props(styles.argumentsBlock)}>Definition</div>
                  <SQLDefinition sql={functionInfo.definition} />
                </div>
              )}
              {!functionInfo?.definition && parsedArgs.length === 0 && (
                <EmptyState message="No definition" />
              )}
            </div>
          )}
        </ScrollArea>
        <FunctionDefinitionModal
          open={showDefinitionModal}
          onClose={() => setShowDefinitionModal(false)}
          name={selectedObject.name}
          schema={selectedObject.schema}
          definition={functionInfo?.definition ?? ''}
        />
      </div>
    )
  }

  return (
    <div {...stylex.props(styles.column2)}>
      <ContextPanelHeader>
        <div {...stylex.props(styles.row3)}>
          <button
            type="button"
            {...stylex.props(styles.nameButton)}
            onClick={() => onViewSchema?.(selectedObject.schema, selectedObject.name, selectedObject.type)}
          >
            {selectedObject.name}
          </button>
          <Badge variant="muted" xstyle={styles.caption}>{selectedObject.schema}</Badge>
        </div>
      </ContextPanelHeader>
      <ScrollArea xstyle={styles.fill}>
        {columnsLoading ? (
          <LoadingState message="Loading columns..." />
        ) : columns && columns.length > 0 ? (
          <TooltipProvider>
            <div {...stylex.props(styles.section)}>
              {columns.map((col) => (
                <Tooltip key={col.name}>
                  <TooltipTrigger
                    {...stylex.props(styles.tooltipTrigger)}
                  >
                    <span {...stylex.props(styles.label)}>
                      <ColumnIcon col={col} />
                      {col.name}
                    </span>
                    <span {...stylex.props(styles.typeText)}>
                      {col.type}
                      {!col.nullable && <span aria-label="Not nullable" {...stylex.props(styles.required)}>*</span>}
                    </span>
                  </TooltipTrigger>
                  <TooltipPopup side="left" sideOffset={8}>
                    <ColumnTooltipContent col={col} />
                  </TooltipPopup>
                </Tooltip>
              ))}
            </div>
          </TooltipProvider>
        ) : (
          <EmptyState message="No columns" />
        )}
      </ScrollArea>
    </div>
  )
}
