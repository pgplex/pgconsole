import * as stylex from '@stylexjs/stylex'
import selectors from './RowDetailPanel.module.css'
import { cn } from '@/lib/utils'
import type { CopyResult } from '@/lib/result-clipboard'
import { Copy, Check, X, ChevronUp, ChevronDown, Expand, Trash2, Pencil, Undo2 } from 'lucide-react'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import { SearchInput } from '../ui/search-input'
import { JsonViewer } from './JsonViewer'
import { useKeyboardShortcut } from '@/hooks/use-keyboard-shortcuts'
import type { ColumnMetadata } from './hooks/useEditorTabs'

const styles = stylex.create({
  copyToClipboardButton: {
    padding: '0.25rem',
    borderRadius: 'var(--radius)',
    color: {
      default: 'var(--color-gray-400)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-600)' },
    },
    transitionProperty:
      'color, background-color, border-color, outline-color, text-decoration-color, fill, stroke',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    transitionDuration: '150ms',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  check: { width: '0.875rem', height: '0.875rem', color: 'var(--color-green-500)' },
  copy: { width: '0.875rem', height: '0.875rem' },
  textMark: { backgroundColor: 'var(--color-yellow-200)', borderRadius: '0' },
  value: {
    width: '100%',
    fontFamily: 'var(--font-mono)',
    paddingInline: '0.5rem',
    paddingBlock: '0.375rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    backgroundColor: 'var(--color-gray-50)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    borderRadius: 'var(--radius)',
  },
  stagedValue: { backgroundColor: 'var(--color-amber-50)', borderColor: 'var(--color-amber-200)' },
  jsonValue: { minHeight: '80px', maxHeight: '16rem', overflow: 'auto' },
  multilineValue: {
    minHeight: '80px',
    maxHeight: '16rem',
    overflow: 'auto',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  },
  singleLineValue: {
    minHeight: '28px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  select: {
    width: '100%',
    paddingInline: '0.5rem',
    paddingBlock: '0.375rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    backgroundColor: 'var(--color-white)',
    borderWidth: '1px',
    borderColor: { default: 'var(--color-gray-300)', ':focus': 'var(--color-blue-500)' },
    borderRadius: 'var(--radius)',
    outlineStyle: { default: null, ':focus': 'none' },
    boxShadow: { default: null, ':focus': '0 0 0 2px var(--color-blue-500)' },
  },
  defaultValue: {
    backgroundColor: 'var(--color-gray-100)',
    fontStyle: 'italic',
    color: 'var(--color-gray-500)',
  },
  textarea: {
    width: '100%',
    paddingInline: '0.5rem',
    paddingBlock: '0.375rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    backgroundColor: 'var(--color-white)',
    borderWidth: '1px',
    borderColor: { default: 'var(--color-gray-300)', ':focus': 'var(--color-blue-500)' },
    borderRadius: 'var(--radius)',
    minHeight: '80px',
    maxHeight: '16rem',
    resize: 'vertical',
    fontFamily: 'var(--font-mono)',
    outlineStyle: { default: null, ':focus': 'none' },
    boxShadow: { default: null, ':focus': '0 0 0 2px var(--color-blue-500)' },
  },
  fieldControls: { display: 'flex', alignItems: 'center', gap: '1rem' },
  fieldOption: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
  },
  input: { borderRadius: 'var(--radius)', borderColor: 'var(--color-gray-300)' },
  panel: {
    position: 'fixed',
    top: '0',
    right: '0',
    height: '100%',
    width: 'min(24rem, 100vw)',
    backgroundColor: 'var(--color-white)',
    borderLeftWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    boxShadow: 'var(--shadow-popup)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 50,
  },
  header: {
    flexShrink: 0,
    padding: '0.75rem 1rem',
    borderBottomWidth: '1px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  toolbar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  editingTitle: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', fontWeight: 500, color: 'var(--color-gray-700)' },
  editingActions: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  compactRow: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  button: { padding: '0.25rem', height: 'auto' },
  currentIndexText: {
    fontWeight: 550,
    fontVariantNumeric: 'tabular-nums',
    fontSize: 'var(--text-caption)',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
    marginLeft: '0.25rem',
  },
  tooltipTrigger: {
    padding: '0.25rem',
    borderRadius: 'var(--radius)',
    color: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--foreground)' },
      ':disabled': 'var(--color-gray-300)',
    },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
    cursor: { default: null, ':disabled': 'not-allowed' },
  },
  tooltipTrigger2: {
    padding: '0.25rem',
    borderRadius: 'var(--radius)',
    color: {
      default: 'var(--color-red-500)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-red-600)' },
      ':disabled': 'var(--color-gray-300)',
    },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-red-50)' },
    },
    cursor: { default: null, ':disabled': 'not-allowed' },
  },
  tooltipTrigger3: {
    padding: '0.25rem',
    borderRadius: 'var(--radius)',
    color: {
      default: 'var(--color-amber-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-amber-700)' },
    },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-amber-50)' },
    },
  },
  scrollRegion2: { flex: '1 1 0%', overflow: 'auto', padding: '1rem' },
  noMatchingColumnsBlock: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
    textAlign: 'center',
    paddingBlock: '1rem',
  },
  fieldHeading: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' },
  fieldName: {
    fontSize: 'var(--text-caption)',
    lineHeight: 'var(--line-height-xs)',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  modified: { color: 'var(--color-amber-600)' },
  highlighted: { color: 'var(--color-blue-600)' },
  unmodified: { color: 'var(--color-gray-700)' },
  error: { marginLeft: '0.25rem', color: 'var(--color-red-500)' },
  columnHint: { marginLeft: '0.25rem', color: 'var(--muted-foreground)' },
  modifiedMark: { marginLeft: '0.25rem', color: 'var(--color-amber-500)' },
  colTypeText: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
  insertDefault: {
    backgroundColor: 'var(--color-green-50)',
    borderColor: 'var(--color-green-200)',
    fontStyle: 'italic',
    color: 'var(--color-gray-500)',
  },
  nullBlock: { fontStyle: 'italic', color: 'var(--muted-foreground)' },
})

interface RowDetailPanelProps {
  copyResult: CopyResult | undefined
  row: Record<string, unknown>
  columns: ColumnMetadata[]
  open: boolean
  onClose: () => void
  onPrevious: () => void
  onNext: () => void
  hasPrevious: boolean
  hasNext: boolean
  scrollToColumn?: string
  currentIndex: number
  totalCount: number
  onExpandJson?: (value: unknown, columnName: string) => void
  onEdit?: () => void
  isEditing?: boolean
  onCancelEdit?: () => void
  onSaveEdit?: (updatedRow: Record<string, unknown>) => void
  onDelete?: () => void
  stagedType?: 'delete' | 'update' | 'insert'
  stagedOverrides?: Record<string, unknown>
  onDiscardStaged?: () => void
  autoEditColumn?: string | null
  onAutoEditHandled?: () => void
  isNewRow?: boolean
}

function CopyButton({ value, copyResult }: { value: string; copyResult: CopyResult }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    await copyResult(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [value, copyResult])

  return (
    <button
      onClick={handleCopy}
      {...stylex.props(styles.copyToClipboardButton)}
      title="Copy to clipboard"
    >
      {copied ? (
        <Check {...stylex.props(styles.check)} />
      ) : (
        <Copy {...stylex.props(styles.copy)} />
      )}
    </button>
  )
}

function isJsonType(type: string): boolean {
  return type === 'json' || type === 'jsonb'
}

function HighlightedText({ text, search }: { text: string; search: string }) {
  if (!search) return <>{text}</>

  const lowerText = text.toLowerCase()
  const lowerSearch = search.toLowerCase()
  const parts: { text: string; highlight: boolean }[] = []
  let lastIndex = 0
  let index = lowerText.indexOf(lowerSearch)

  while (index !== -1) {
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index), highlight: false })
    }
    parts.push({ text: text.slice(index, index + search.length), highlight: true })
    lastIndex = index + search.length
    index = lowerText.indexOf(lowerSearch, lastIndex)
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), highlight: false })
  }

  return (
    <>
      {parts.map((part, i) =>
        part.highlight ? (
          <mark key={i} {...stylex.props(styles.textMark)}>
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  )
}

function formatValue(value: unknown, type: string): string {
  if (value === null || value === undefined) {
    return ''
  }

  if (isJsonType(type)) {
    try {
      // Try to parse and pretty-print JSON
      const parsed = typeof value === 'string' ? JSON.parse(value) : value
      return JSON.stringify(parsed, null, 2)
    } catch {
      return String(value)
    }
  }

  return String(value)
}


function ValueRenderer({ value, search, isJson, isStaged }: { value: string; search: string; isJson: boolean; isStaged?: boolean }) {
  const isMultiline = value.includes('\n') || value.length > 50
  const stagedStyles = isStaged ? styles.stagedValue : undefined

  if (isJson && !search) {
    return (
      <div className={cn(styles.value, stagedStyles, styles.jsonValue)}>
        <JsonViewer value={value} />
      </div>
    )
  }

  return (
    <div className={cn(styles.value, stagedStyles, isMultiline ? styles.multilineValue : styles.singleLineValue)}>
      <HighlightedText text={value} search={search} />
    </div>
  )
}

function EditableField({
  colName,
  value,
  colType,
  isNullable,
  hasDefault,
  isNewRow,
  onChange,
  onSetNull,
  onSetDefault,
  autoFocus,
}: {
  colName: string
  value: unknown
  colType: string
  isNullable: boolean
  hasDefault: boolean
  isNewRow: boolean
  onChange: (value: string) => void
  onSetNull: () => void
  onSetDefault: () => void
  autoFocus?: boolean
}) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(null)
  const isNull = value === null
  const isDefault = value === undefined
  const isJson = isJsonType(colType)
  const isBool = colType === 'boolean' || colType === 'bool'

  // Focus the input when autoFocus is true
  useEffect(() => {
    if (autoFocus) {
      // setTimeout ensures DOM is ready when panel opens fresh
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [autoFocus])

  // Format value for editing
  const editValue = isNull || isDefault
    ? ''
    : isJson
      ? typeof value === 'string' ? value : JSON.stringify(value, null, 2)
      : String(value)

  const isMultiline = isJson || editValue.includes('\n') || editValue.length > 100

  // Show "Use DEFAULT" checkbox only for new rows and columns with defaults
  const showDefaultCheckbox = isNewRow && hasDefault

  if (isBool) {
    return (
      <div className={selectors.div}>
        <select
          aria-label={colName}
          ref={inputRef as React.RefObject<HTMLSelectElement>}
          value={isDefault ? 'default' : isNull ? 'null' : String(value)}
          onChange={(e) => {
            if (e.target.value === 'null') {
              onSetNull()
            } else if (e.target.value === 'default') {
              onSetDefault()
            } else {
              onChange(e.target.value)
            }
          }}
          {...stylex.props(styles.select)}
        >
          {showDefaultCheckbox && <option value="default">DEFAULT</option>}
          {isNullable && <option value="null">null</option>}
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      </div>
    )
  }

  return (
    <div className={selectors.div}>
      {isDefault ? (
        <div className={cn(styles.value, styles.defaultValue)}>DEFAULT</div>
      ) : isMultiline ? (
        <textarea
          aria-label={colName}
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={editValue}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isNull ? 'null' : ''}
          {...stylex.props(styles.textarea)}
          rows={4}
        />
      ) : (
        <input
          aria-label={colName}
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          value={editValue}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isNull ? 'null' : ''}
          {...stylex.props(styles.select)}
        />
      )}
      <div {...stylex.props(styles.fieldControls)}>
        {showDefaultCheckbox && (
          <label {...stylex.props(styles.fieldOption)}>
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => {
                if (e.target.checked) {
                  onSetDefault()
                } else {
                  onChange('')
                }
              }}
              {...stylex.props(styles.input)}
            />
            Use DEFAULT
          </label>
        )}
        {isNullable && !isDefault && (
          <label {...stylex.props(styles.fieldOption)}>
            <input
              type="checkbox"
              checked={isNull}
              onChange={(e) => {
                if (e.target.checked) {
                  onSetNull()
                } else {
                  onChange('')
                }
              }}
              {...stylex.props(styles.input)}
            />
            Set to NULL
          </label>
        )}
      </div>
    </div>
  )
}

export function RowDetailPanel({
  copyResult,
  row,
  columns,
  open,
  onClose,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  scrollToColumn,
  currentIndex,
  totalCount,
  onExpandJson,
  onEdit,
  isEditing,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  stagedType,
  stagedOverrides,
  onDiscardStaged,
  autoEditColumn,
  onAutoEditHandled,
  isNewRow,
}: RowDetailPanelProps) {
  const [search, setSearch] = useState('')
  const [highlightedColumn, setHighlightedColumn] = useState<string | null>(null)
  const [editedValues, setEditedValues] = useState<Record<string, unknown>>({})
  const columnRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const contentRef = useRef<HTMLDivElement>(null)

  // Initialize edited values when entering edit mode
  useEffect(() => {
    if (isEditing) {
      setEditedValues({ ...row })
    } else {
      setEditedValues({})
    }
  }, [isEditing, row])

  const handleFieldChange = useCallback((colName: string, value: string, colType: string) => {
    setEditedValues(prev => {
      // Try to preserve type for numbers and booleans
      if (colType === 'integer' || colType === 'int4' || colType === 'int8' || colType === 'bigint' || colType === 'smallint') {
        const num = parseInt(value, 10)
        return { ...prev, [colName]: isNaN(num) ? value : num }
      }
      if (colType === 'numeric' || colType === 'decimal' || colType === 'real' || colType === 'float4' || colType === 'float8' || colType === 'double precision') {
        const num = parseFloat(value)
        return { ...prev, [colName]: isNaN(num) ? value : num }
      }
      if (colType === 'boolean' || colType === 'bool') {
        return { ...prev, [colName]: value.toLowerCase() === 'true' }
      }
      return { ...prev, [colName]: value }
    })
  }, [])

  const handleSave = useCallback(() => {
    if (onSaveEdit) {
      onSaveEdit(editedValues)
    }
  }, [editedValues, onSaveEdit])

  // Check if all required PK columns are filled for new rows
  const missingRequiredPK = useMemo(() => {
    if (!isNewRow) return false
    return columns.some(col => {
      if (!col.isPrimaryKey) return false
      const value = editedValues[col.name]
      // For columns with defaults, undefined means "USE DEFAULT" which is valid
      if (col.hasDefault && value === undefined) return false
      // PK is missing if empty string, null, or undefined (when no default)
      return value === '' || value === null || value === undefined
    })
  }, [columns, editedValues, isNewRow])

  const hasChanges = useMemo(() => {
    // For new rows, check if PK columns are filled
    if (isNewRow) return !missingRequiredPK
    return columns.some(col => editedValues[col.name] !== row[col.name])
  }, [columns, editedValues, row, isNewRow, missingRequiredPK])

  // Filter columns based on search (matches column name or value)
  const filteredColumns = useMemo(() => {
    if (!search) return columns
    const lowerSearch = search.toLowerCase()
    return columns.filter((col) => {
      const colMatch = col.name.toLowerCase().includes(lowerSearch)
      const value = row[col.name]
      const valueMatch = value !== null && value !== undefined &&
        String(value).toLowerCase().includes(lowerSearch)
      return colMatch || valueMatch
    })
  }, [columns, row, search])

  // Clear search when row changes
  useEffect(() => {
    setSearch('')
  }, [row])

  // Scroll to target column when panel opens and highlight it
  useEffect(() => {
    if (open && scrollToColumn) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        const element = columnRefs.current.get(scrollToColumn)
        if (element && contentRef.current) {
          element.scrollIntoView({ behavior: 'instant', block: 'center' })
        }
      })
      setHighlightedColumn(scrollToColumn)
    } else {
      setHighlightedColumn(null)
    }
  }, [open, scrollToColumn])

  // Clear autoEditColumn after focus has been applied
  useEffect(() => {
    if (open && isEditing && autoEditColumn) {
      const timer = setTimeout(() => onAutoEditHandled?.(), 50)
      return () => clearTimeout(timer)
    }
  }, [open, isEditing, autoEditColumn, onAutoEditHandled])

  useKeyboardShortcut('row-detail-close', 'Escape', () => {
    if (isEditing && onCancelEdit) {
      onCancelEdit()
    } else {
      onClose()
    }
  }, { when: () => open })

  if (!open) return null

  return createPortal(
    <div {...stylex.props(styles.panel)}>
      {/* Header */}
      <div {...stylex.props(styles.header)}>
        <div {...stylex.props(styles.toolbar)}>
          {isEditing ? (
            <>
              <span {...stylex.props(styles.editingTitle)}>{isNewRow ? 'New row' : 'Editing row'}</span>
              <div {...stylex.props(styles.editingActions)}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onCancelEdit}
                >
                  Cancel
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSave}
                  disabled={!hasChanges}
                >
                  Save
                </Button>
              </div>
            </>
          ) : (
            <>
              <div {...stylex.props(styles.compactRow)}>
                <Button
                  variant="ghost"
                  size="sm"
                  xstyle={styles.button}
                  onClick={onPrevious}
                  disabled={!hasPrevious}
                  title="Previous row (k or ↑)"
                >
                  <ChevronUp />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  xstyle={styles.button}
                  onClick={onNext}
                  disabled={!hasNext}
                  title="Next row (j or ↓)"
                >
                  <ChevronDown />
                </Button>
                <span {...stylex.props(styles.currentIndexText)}>
                  Row {currentIndex} of {totalCount}
                </span>
              </div>
              <div {...stylex.props(styles.compactRow)}>
                {onEdit && (
                  <Tooltip>
                    <TooltipTrigger
                      aria-label="Edit row"
                      className={cn(styles.tooltipTrigger, selectors.tooltipTrigger)}
                      onClick={stagedType ? undefined : onEdit}
                      disabled={!!stagedType}
                    >
                      <Pencil size={17} />
                    </TooltipTrigger>
                    <TooltipContent>
                      {stagedType ? `Cannot edit row staged for ${stagedType}` : 'Edit row'}
                    </TooltipContent>
                  </Tooltip>
                )}
                {onDelete && (
                  <Tooltip>
                    <TooltipTrigger
                      aria-label="Stage row for deletion"
                      className={cn(styles.tooltipTrigger2, selectors.tooltipTrigger2)}
                      onClick={stagedType ? undefined : onDelete}
                      disabled={!!stagedType}
                    >
                      <Trash2 size={17} />
                    </TooltipTrigger>
                    <TooltipContent>
                      {stagedType ? `Row already staged for ${stagedType}` : 'Stage row for deletion'}
                    </TooltipContent>
                  </Tooltip>
                )}
                {stagedType && onDiscardStaged && (
                  <Tooltip>
                    <TooltipTrigger
                      aria-label="Discard staged change"
                      {...stylex.props(styles.tooltipTrigger3)}
                      onClick={onDiscardStaged}
                    >
                      <Undo2 size={17} />
                    </TooltipTrigger>
                    <TooltipContent>
                      Discard staged change
                    </TooltipContent>
                  </Tooltip>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  xstyle={styles.button}
                  aria-label="Close row details"
                  onClick={onClose}
                >
                  <X />
                </Button>
              </div>
            </>
          )}
        </div>
        {!isEditing && (
          <SearchInput
            aria-label="Search columns"
            placeholder="Search columns"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            size="sm"
          />
        )}
      </div>

      {/* Content */}
      <div ref={contentRef} className={cn(styles.scrollRegion2, selectors.scrollRegion2)}>
        {filteredColumns.length === 0 ? (
          <div {...stylex.props(styles.noMatchingColumnsBlock)}>
            No matching columns
          </div>
        ) : (
          filteredColumns.map((col) => {
            const { name: colName, type: colType } = col
            // Use editedValues if populated, otherwise fall back to row (handles first render before effect runs)
            const value = isEditing ? (colName in editedValues ? editedValues[colName] : row[colName]) : row[colName]
            const isNull = value === null
            const isUndefined = value === undefined
            const formattedValue = formatValue(value, colType)
            const isModified = isEditing && editedValues[colName] !== row[colName]
            const isStaged = !isEditing && stagedOverrides && colName in stagedOverrides
            // For staged inserts, undefined values mean DEFAULT (read-only view)
            const isStagedInsert = stagedType === 'insert'
            const showDefault = isUndefined && isStagedInsert && !isEditing

            const isHighlighted = highlightedColumn === colName

            return (
              <div
                key={colName}
                ref={(el) => {
                  if (el) {
                    columnRefs.current.set(colName, el)
                  } else {
                    columnRefs.current.delete(colName)
                  }
                }}
              >
                {/* Column header: name + type */}
                <div {...stylex.props(styles.fieldHeading)}>
                  <span className={cn(styles.fieldName, isModified || isStaged ? styles.modified : isHighlighted ? styles.highlighted : styles.unmodified)}>
                    {isEditing ? colName : <HighlightedText text={colName} search={search} />}
                    {col.isPrimaryKey && isNewRow && !col.hasDefault && <span {...stylex.props(styles.error)}>*</span>}
                    {col.isPrimaryKey && <span {...stylex.props(styles.columnHint)}>(PK{isNewRow && !col.hasDefault ? ', required' : ''})</span>}
                    {col.hasDefault && <span {...stylex.props(styles.columnHint)}>(has default)</span>}
                    {(isModified || isStaged) && <span {...stylex.props(styles.modifiedMark)}>*</span>}
                  </span>
                  <div {...stylex.props(styles.compactRow)}>
                    <span {...stylex.props(styles.colTypeText)}>{colType}</span>
                    {!isEditing && isJsonType(colType) && !isNull && !isUndefined && onExpandJson && (
                      <button
                        onClick={() => onExpandJson(value, colName)}
                        {...stylex.props(styles.copyToClipboardButton)}
                        title="Expand JSON"
                      >
                        <Expand {...stylex.props(styles.copy)} />
                      </button>
                    )}
                    {copyResult && !isEditing && !showDefault && <CopyButton value={formattedValue} copyResult={copyResult} />}
                  </div>
                </div>

                {/* Value - editable or read-only */}
                {isEditing ? (
                  <EditableField
                    colName={colName}
                    value={value}
                    colType={colType}
                    isNullable={col.isNullable}
                    hasDefault={col.hasDefault}
                    isNewRow={isNewRow || false}
                    onChange={(newValue) => handleFieldChange(colName, newValue, colType)}
                    onSetNull={() => setEditedValues(prev => ({ ...prev, [colName]: null }))}
                    onSetDefault={() => setEditedValues(prev => ({ ...prev, [colName]: undefined }))}
                    autoFocus={autoEditColumn === colName}
                  />
                ) : showDefault ? (
                  <div className={cn(styles.value, styles.insertDefault)}>DEFAULT</div>
                ) : isNull ? (
                  <div className={cn(styles.value, isStaged ? styles.stagedValue : undefined, styles.nullBlock)}>null</div>
                ) : (
                  <ValueRenderer value={formattedValue} search={search} isJson={isJsonType(colType)} isStaged={isStaged} />
                )}
              </div>
            )
          })
        )}
      </div>
    </div>,
    document.body
  )
}
