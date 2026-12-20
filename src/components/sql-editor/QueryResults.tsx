import * as stylex from '@stylexjs/stylex'
import selectors from './QueryResults.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState, useMemo, useEffect, memo, useRef, useCallback } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Table2, ChevronLeft, ChevronRight, Clipboard, Download, MoreHorizontal, X, Expand, Plus, Pin, ArrowUp, ArrowDown } from 'lucide-react'
import { Spinner } from '../ui/spinner'
import { TabBar } from '../ui/tab-bar'
import { SearchInput } from '../ui/search-input'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import type { QueryResult, ResultTab, DisplayRow, RowStatus, RowUpdate } from './hooks/useEditorTabs'
import { EXPORT_FORMATS, exportRows, serializeExport, type ExportFormat } from '@/lib/export-csv'
import { resultClipboard } from '@/lib/result-clipboard'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from '../ui/menu'
import { queryClient } from '@/lib/connect-client'
import { RowDetailPanel } from './RowDetailPanel'
import { JsonExpandModal } from './JsonExpandModal'
import { useKeyboardShortcut } from '@/hooks/use-keyboard-shortcuts'
import { useRowSelection } from '@/hooks/useRowSelection'
import { useExecuteSQL } from '@/hooks/useQuery'
import { useConnectionPermissions } from '@/hooks/usePermissions'
import { StagedChangesModal } from './StagedChangesModal'
import { generateDeleteSQL, generateUpdateSQL, generateInsertSQL, type StagedChange } from '@/lib/staged-changes'

const styles = stylex.create({
  textMark: { backgroundColor: 'var(--color-yellow-200)', borderRadius: '0' },
  pagination: { display: 'flex', alignItems: 'center', gap: '0.125rem' },
  pageArrow: {
    padding: '0.125rem',
    borderRadius: 'var(--radius)',
    color: 'var(--color-gray-400)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
    opacity: { default: null, ':disabled': 0.3 },
    cursor: { default: null, ':disabled': 'not-allowed' },
  },
  chevronLeft: { width: '0.75rem', height: '0.75rem' },
  ellipsis: { paddingInline: '0.25rem', color: 'var(--color-gray-400)' },
  pageButton: {
    minWidth: '20px',
    height: '1.25rem',
    paddingInline: '0.25rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontWeight: 500,
    transitionProperty:
      'color, background-color, border-color, outline-color, text-decoration-color, fill, stroke',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    transitionDuration: '150ms',
  },
  currentPage: {
    backgroundColor: 'var(--color-white)',
    borderWidth: '1px',
    borderColor: 'var(--color-blue-500)',
    color: 'var(--color-blue-600)',
  },
  otherPage: {
    color: 'var(--color-gray-600)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  resultPane: { height: '100%', display: 'flex', flexDirection: 'column' },
  errorContainer: { flex: '1 1 0%', padding: '1rem', overflow: 'auto' },
  errorBlock: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-red-600)',
    whiteSpace: 'pre-wrap',
  },
  executedInBlock: {
    height: '2rem',
    paddingInline: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
  },
  tableScroller: { flex: '1 1 0%', overflow: 'auto' },
  tableHeader: {
    position: 'sticky',
    top: '0',
    zIndex: 10,
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
  },
  columnHeader: {
    width: '100%',
    paddingInline: '0.5rem',
    height: '32px',
    fontSize: '13px',
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-gray-700)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    borderRightWidth: { default: '1px', ':last-child': '0' },
    borderColor: 'var(--color-gray-200)',
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    gap: '0.125rem',
    cursor: 'pointer',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  truncated: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  arrowUp: { width: '0.75rem', height: '0.75rem', flexShrink: 0, color: 'var(--foreground)' },
  pinnedRows: {
    position: 'sticky',
    zIndex: 9,
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-300)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
    marginBottom: '0.25rem',
  },
  pinnedRow: {
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-100)',
    userSelect: 'none',
  },
  insertedRow: { backgroundColor: 'var(--color-green-100)' },
  deletedRow: { backgroundColor: 'var(--color-red-100)', color: 'var(--color-gray-400)' },
  updatedRow: { backgroundColor: 'var(--color-amber-100)' },
  selectedRow: { backgroundColor: 'var(--color-blue-50)' },
  idlePinnedRow: {
    backgroundColor: {
      default: 'var(--color-white)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-50)' },
    },
  },
  cell: {
    position: 'relative',
    paddingInline: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    fontFamily: 'var(--font-mono)',
    fontSize: '13px',
    lineHeight: 'var(--line-height-xs)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    borderRightWidth: { default: '1px', ':last-child': '0' },
    borderColor: 'var(--color-gray-100)',
    cursor: 'pointer',
  },
  overriddenValue: { fontWeight: 500 },
  defaultValue: { color: 'var(--color-gray-400)', fontStyle: 'italic' },
  emptyValue: { color: 'var(--color-gray-300)', fontStyle: 'italic' },
  expandJSONButton: {
    position: 'absolute',
    right: '0.25rem',
    paddingInline: '0.375rem',
    paddingBlock: '0.125rem',
    borderRadius: 'var(--radius)',
    backgroundColor: {
      default: 'var(--color-white)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-50)' },
    },
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    opacity: 0,
    transitionProperty: 'opacity',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    transitionDuration: '150ms',
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  expand: { width: '0.75rem', height: '0.75rem', color: 'var(--color-gray-500)' },
  expandText: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--color-gray-500)' },
  pinnedRowControls: {
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: '0.5rem',
  },
  pin: { width: '0.75rem', height: '0.75rem', color: 'var(--muted-foreground)' },
  virtualRow: {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '100%',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-100)',
    userSelect: 'none',
  },
  normalRow: {
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-50)' },
    },
  },
  rowTarget: { cursor: 'pointer' },
  footer: {
    flexShrink: 0,
    height: '1.5rem',
    paddingInline: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
  },
  footerControls: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  contextMenu: {
    position: 'fixed',
    zIndex: 50,
    backgroundColor: 'var(--color-white)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    borderRadius: 'var(--radius-panel)',
    boxShadow: 'var(--shadow-popup)',
    paddingBlock: '0.25rem',
    minWidth: '140px',
  },
  menuAction: {
    width: '100%',
    paddingInline: '0.75rem',
    paddingBlock: '0.375rem',
    textAlign: 'left',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    display: 'flex',
    alignItems: 'center',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  fill: { flex: '1 1 0%' },
  spaceText: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-400)',
    marginLeft: '0.75rem',
  },
  duplicateRowButton: {
    width: '100%',
    paddingInline: '0.75rem',
    paddingBlock: '0.375rem',
    textAlign: 'left',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  discardButton: {
    width: '100%',
    paddingInline: '0.75rem',
    paddingBlock: '0.375rem',
    textAlign: 'left',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-amber-600)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  spinner: { width: '1.25rem', height: '1.25rem', color: 'var(--color-gray-400)' },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  processId: { marginLeft: '0.5rem', color: 'var(--color-gray-400)' },
  button3: {
    color: 'var(--color-red-600)',
    borderColor: {
      default: 'var(--color-red-200)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-red-300)' },
    },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-red-50)' },
    },
  },
  x: { width: '0.75rem', height: '0.75rem', marginRight: '0.25rem' },
  executingContentBlock: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.75rem',
  },
  emptyResults: {
    flexDirection: 'column',
    gap: '0.625rem',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--muted-foreground)',
  },
  panel: { containerType: 'inline-size', height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' },
  executingContentBlock2: {
    position: 'absolute',
    inset: '0',
    zIndex: 40,
    backgroundColor: 'color-mix(in oklab, var(--color-white) 60%, transparent)',
    backdropFilter: 'blur(1px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.75rem',
  },
  stagedChanges: {
    position: 'absolute',
    top: '-0.75rem',
    left: '50%',
    translate: '-50% 0',
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.375rem',
    backgroundColor: 'color-mix(in oklab, var(--color-white) 80%, transparent)',
    backdropFilter: 'blur(8px)',
    borderRadius: 'var(--radius)',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    borderWidth: '1px',
    borderColor: 'color-mix(in oklab, var(--color-gray-200) 50%, transparent)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
  },
  discardButton2: {
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    color: {
      default: 'var(--color-gray-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-900)' },
    },
    backgroundColor: {
      default: 'var(--color-white)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
    borderWidth: '1px',
    borderColor: 'var(--color-gray-300)',
    borderRadius: 'var(--radius)',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  },
  previewChangesButton: {
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    color: 'var(--primary-foreground)',
    backgroundColor: {
      default: 'var(--primary)',
      '@media (hover: hover)': {
        default: null,
        ':hover': 'color-mix(in oklab, var(--primary) 80%, transparent)',
      },
    },
    borderRadius: 'var(--radius)',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
  },
  statementCountText: {
    paddingInline: '0.375rem',
    paddingBlock: '0.125rem',
    backgroundColor: 'color-mix(in oklab, var(--primary-foreground) 20%, transparent)',
    color: 'var(--primary-foreground)',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontWeight: 500,
  },
  toolbar: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
    paddingBlock: '0.25rem',
  },
  errorText: { color: 'var(--color-red-500)' },
  flexible: { flex: '1 1 0%', minWidth: '0' },
  actions: { flexShrink: 0, paddingInline: '0.5rem', display: 'flex', alignItems: 'center' },
  searchInput: { width: 'clamp(8rem, 25cqi, 12rem)', marginRight: '0.5rem' },
  content: { flex: '1 1 0%', minHeight: '0', position: 'relative' },
  centered: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-500)',
  },
  icon16: { width: '1rem', height: '1rem' },
})

function rowStyle(status: RowStatus | undefined, selected: boolean, idle: stylex.StaticStyles) {
  if (status === 'staged-insert') return styles.insertedRow
  if (status === 'staged-delete') return styles.deletedRow
  if (status === 'staged-update') return styles.updatedRow
  return selected ? styles.selectedRow : idle
}

function isJsonType(type: string): boolean {
  return type === 'json' || type === 'jsonb'
}

// Helper to check if row is staged
const isStaged = (status: RowStatus) =>
  status === 'staged-delete' || status === 'staged-update' || status === 'staged-insert'

// Helper to update a single row in displayRows
const updateRow = (rows: DisplayRow[], idx: number, update: Partial<DisplayRow>): DisplayRow[] =>
  rows.map((row, i) => i === idx ? { ...row, ...update } : row)

interface QueryResultsProps {
  resultTabs: ResultTab[]
  onRowsChange: (id: string, update: RowUpdate) => void
  activeResultTabId: string | null
  onResultTabChange: (resultTabId: string) => void
  isExecuting: boolean
  isCancelling?: boolean
  cancelFailed?: boolean
  executingPid?: number | null
  onCancelQuery?: () => void
  target: DatabaseTarget
  onRefreshQuery?: (sql: string) => void
}

const ROW_HEIGHT = 32
const ROWS_PER_PAGE = 10000
const HEADER_ROW_HEIGHT = 33 // sticky header height including border

// Font specifications for text measurement
const HEADER_FONT = '600 13px "Figtree Variable", sans-serif'
const CELL_FONT = '400 13px "JetBrains Mono Variable", monospace'

// Measure text width using canvas
let measurementCanvas: HTMLCanvasElement | null = null
function measureText(text: string, font: string): number {
  if (!measurementCanvas) {
    measurementCanvas = document.createElement('canvas')
  }
  const context = measurementCanvas.getContext('2d')!
  context.font = font
  return context.measureText(text).width
}

// Highlight matching text in a string
const HighlightedText = memo(function HighlightedText({
  text,
  filter,
}: {
  text: string
  filter: string
}) {
  if (!filter) return <>{text}</>

  const lowerText = text.toLowerCase()
  const lowerFilter = filter.toLowerCase()
  const parts: { text: string; highlight: boolean }[] = []
  let lastIndex = 0
  let index = lowerText.indexOf(lowerFilter)

  while (index !== -1) {
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index), highlight: false })
    }
    parts.push({ text: text.slice(index, index + filter.length), highlight: true })
    lastIndex = index + filter.length
    index = lowerText.indexOf(lowerFilter, lastIndex)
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
})

// Generate page numbers to display
function getPageNumbers(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages: (number | 'ellipsis')[] = []

  // Always show first page
  pages.push(1)

  if (currentPage <= 3) {
    // Near start: 1, 2, 3, 4, ..., last
    pages.push(2, 3, 4, 'ellipsis', totalPages)
  } else if (currentPage >= totalPages - 2) {
    // Near end: 1, ..., last-3, last-2, last-1, last
    pages.push('ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
  } else {
    // Middle: 1, ..., curr-1, curr, curr+1, ..., last
    pages.push('ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages)
  }

  return pages
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  if (totalPages <= 1) return null

  const pageNumbers = getPageNumbers(currentPage, totalPages)

  return (
    <div {...stylex.props(styles.pagination)}>
      {/* Previous button */}
      <button
        aria-label="Previous page"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        {...stylex.props(styles.pageArrow)}
      >
        <ChevronLeft {...stylex.props(styles.chevronLeft)} />
      </button>

      {/* Page numbers */}
      {pageNumbers.map((page, idx) =>
        page === 'ellipsis' ? (
          <span key={`ellipsis-${idx}`} {...stylex.props(styles.ellipsis)}>
            <MoreHorizontal {...stylex.props(styles.chevronLeft)} />
          </span>
        ) : (
          <button
            key={page}
            aria-current={page === currentPage ? 'page' : undefined}
            onClick={() => onPageChange(page)}
            className={cn(styles.pageButton, page === currentPage ? styles.currentPage : styles.otherPage)}
          >
            {page}
          </button>
        )
      )}

      {/* Next button */}
      <button
        aria-label="Next page"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        {...stylex.props(styles.pageArrow)}
      >
        <ChevronRight {...stylex.props(styles.chevronLeft)} />
      </button>
    </div>
  )
}

type SortState = { column: string; direction: 'asc' | 'desc' } | null

interface ResultContentProps {
  result: QueryResult
  filter: string
  allDisplayRows: DisplayRow[]
  displayRows: DisplayRow[]
  canonicalIndexMap: Map<DisplayRow, number>
  selectedRowIndex: number | null
  onRowClick: (rowIndex: number, row: Record<string, unknown>, column?: string) => void
  onRowDoubleClick: (rowIndex: number, row: Record<string, unknown>, column: string) => void
  onExpandJson: (value: unknown, columnName: string, rowIndex: number) => void
  selectedIndices: Set<number>
  onRowSelect: (rowIndex: number, event: React.MouseEvent) => void
  onDeleteRows: (indices: number[]) => void
  onDuplicateRows: (indices: number[]) => void
  onDiscardRows: (indices: number[]) => void
  onPinRows: (indices: number[]) => void
  onUnpinRows: (indices: number[]) => void
  onRowHover: (rowIndex: number | null) => void
  hasWrite: boolean
  isExplainResult: boolean
  sort: SortState
  onSortChange: (sort: SortState) => void
}

function ResultContent({ result, filter, allDisplayRows, displayRows, canonicalIndexMap, selectedRowIndex, onRowClick, onRowDoubleClick, onExpandJson, selectedIndices, onRowSelect, onDeleteRows, onDuplicateRows, onDiscardRows, onPinRows, onUnpinRows, onRowHover, hasWrite, isExplainResult, sort, onSortChange }: ResultContentProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; rowIndex: number; rowStatus: RowStatus } | null>(null)

  const handleHeaderClick = useCallback((columnName: string) => {
    onSortChange(
      sort?.column !== columnName ? { column: columnName, direction: 'asc' }
      : sort.direction === 'asc' ? { column: columnName, direction: 'desc' }
      : null
    )
    setCurrentPage(1)
  }, [sort, onSortChange])

  // Close context menu on click outside
  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null)
    if (contextMenu) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [contextMenu])

  const handleContextMenu = useCallback((e: React.MouseEvent, rowIndex: number, rowStatus: RowStatus) => {
    e.preventDefault()
    if (isExplainResult) return

    if (!selectedIndices.has(rowIndex)) {
      onRowSelect(rowIndex, e)
    }
    setContextMenu({ x: e.clientX, y: e.clientY, rowIndex, rowStatus })
  }, [selectedIndices, onRowSelect, isExplainResult])

  const handleDeleteFromContextMenu = useCallback(() => {
    if (selectedIndices.size > 0) {
      onDeleteRows(Array.from(selectedIndices))
    }
    setContextMenu(null)
  }, [selectedIndices, onDeleteRows])

  const handleDuplicateFromContextMenu = useCallback(() => {
    if (selectedIndices.size > 0) {
      onDuplicateRows(Array.from(selectedIndices))
    }
    setContextMenu(null)
  }, [selectedIndices, onDuplicateRows])

  const handleDiscardFromContextMenu = useCallback(() => {
    if (selectedIndices.size > 0) {
      onDiscardRows(Array.from(selectedIndices))
    }
    setContextMenu(null)
  }, [selectedIndices, onDiscardRows])

  const handlePinFromContextMenu = useCallback(() => {
    if (selectedIndices.size > 0) {
      onPinRows(Array.from(selectedIndices))
    }
    setContextMenu(null)
  }, [selectedIndices, onPinRows])

  const handleUnpinFromContextMenu = useCallback(() => {
    if (selectedIndices.size > 0) {
      onUnpinRows(Array.from(selectedIndices))
    }
    setContextMenu(null)
  }, [selectedIndices, onUnpinRows])

  // Collect pinned rows from the full (unfiltered) set for the sticky section
  const pinnedItems = useMemo(() => {
    const pinned: { row: DisplayRow; pos: number }[] = []
    allDisplayRows.forEach((row, idx) => {
      if (row.pinned) {
        pinned.push({ row, pos: idx })
      }
    })
    return pinned
  }, [allDisplayRows])

  // Calculate pagination
  const totalPages = Math.max(1, Math.ceil(displayRows.length / ROWS_PER_PAGE))

  // Reset to page 1 when filter changes or when current page exceeds total
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1)
    }
  }, [displayRows.length, totalPages, currentPage])

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [filter])

  // Get rows for current page
  const pageStartIndex = (currentPage - 1) * ROWS_PER_PAGE
  const paginatedRows = useMemo(() => {
    return displayRows.slice(pageStartIndex, pageStartIndex + ROWS_PER_PAGE)
  }, [displayRows, pageStartIndex])

  const virtualizer = useVirtualizer({
    count: paginatedRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 5,
  })

  // Scroll to top when page changes
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [currentPage])

  // Calculate adaptive column widths based on header and content
  // Must be called before early returns to follow React's rules of hooks
  const columnWidths = useMemo(() => {
    const PADDING = 22
    const MIN = 80
    const MAX = 400

    return result.columns.map((col) => {
      // Header: 1.2x multiplier for canvas vs browser font rendering differences + 14px for sort icon
      const headerWidth = Math.ceil(measureText(col.name, HEADER_FONT) * 1.2) + PADDING + 14

      // Content: sample first 200 rows
      let contentWidth = 0
      for (const row of result.rows.slice(0, 200)) {
        const value = row[col.name]
        if (value !== null) {
          contentWidth = Math.max(contentWidth, measureText(String(value), CELL_FONT))
        }
      }
      contentWidth += PADDING

      return Math.min(Math.max(headerWidth, contentWidth, MIN), MAX)
    })
  }, [result.rows, result.columns])

  // Build grid template columns string
  const gridTemplateColumns = columnWidths.map(w => `${w}px`).join(' ')

  // Calculate total grid width to fix background rendering on scroll
  const totalGridWidth = columnWidths.reduce((sum, w) => sum + w, 0)

  const normalRowCount = displayRows.filter(r => r.status === 'normal').length
  const isFiltered = filter && normalRowCount !== result.rows.length

  // Early return for error case - must be after all hooks
  if (result.error) {
    const time = result.executionTime >= 1000
      ? `${(result.executionTime / 1000).toFixed(1)}s`
      : `${result.executionTime}ms`
    return (
      <div {...stylex.props(styles.resultPane)}>
        <div {...stylex.props(styles.errorContainer)}>
          <div {...stylex.props(styles.errorBlock)}>
            {result.error}
          </div>
        </div>
        <div {...stylex.props(styles.executedInBlock)}>
          Executed in {time}
        </div>
      </div>
    )
  }

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page)
    }
  }

  return (
    <div {...stylex.props(styles.resultPane)}>
      {/* Scroll container with sticky header */}
      <div ref={scrollRef} {...stylex.props(styles.tableScroller)}>
        {/* Sticky header row */}
        <div
          className={stylex.props(styles.tableHeader).className}
          style={{ display: 'grid', gridTemplateColumns: `${gridTemplateColumns} 1fr`, minWidth: totalGridWidth }}
        >
          {result.columns.map((col) => (
            <Tooltip key={col.name}>
              <TooltipTrigger
                {...stylex.props(styles.columnHeader)}
                onClick={() => handleHeaderClick(col.name)}
              >
                <span {...stylex.props(styles.truncated)}>{col.name}</span>
                {sort?.column === col.name && (
                  sort.direction === 'asc'
                    ? <ArrowUp {...stylex.props(styles.arrowUp)} />
                    : <ArrowDown {...stylex.props(styles.arrowUp)} />
                )}
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={4}>
                <span>{col.type || 'unknown'}</span>
              </TooltipContent>
            </Tooltip>
          ))}
          {/* Filler cell for remaining header width */}
          <div />
        </div>

        {/* Pinned rows - sticky below header, duplicated from main grid */}
        {pinnedItems.length > 0 && (
          <div
            className={stylex.props(styles.pinnedRows).className}
            style={{ top: HEADER_ROW_HEIGHT }}
          >
            {pinnedItems.map(({ row: pinnedRow, pos }) => {
              const globalRowIndex = pos + 1
              const { data, status, originalData } = pinnedRow
              const isSelected = selectedIndices.has(globalRowIndex) || selectedRowIndex === globalRowIndex
              const isStagedInsert = status === 'staged-insert'

              const rowClassName = stylex.props(styles.pinnedRow, rowStyle(status, isSelected, styles.idlePinnedRow)).className

              return (
                <div
                  key={globalRowIndex}
                  className={rowClassName}
                  style={{
                    height: `${ROW_HEIGHT}px`,
                    display: 'grid',
                    gridTemplateColumns: `${gridTemplateColumns} 1fr`,
                    minWidth: totalGridWidth,
                  }}
                  onContextMenu={(e) => handleContextMenu(e, globalRowIndex, status)}
                  onMouseEnter={() => onRowHover(globalRowIndex)}
                  onMouseLeave={() => onRowHover(null)}
                >
                  {result.columns.map((col) => {
                    const isJson = isJsonType(col.type)
                    const cellValue = data[col.name]
                    const isOverridden = status === 'staged-update' && originalData && originalData[col.name] !== cellValue
                    const isDefaultValue = isStagedInsert && cellValue === undefined
                    return (
                      <div
                        key={col.name}
                        className={cn(styles.cell, selectors.cell, isOverridden && styles.overriddenValue)}
                        onClick={(e) => {
                          onRowSelect(globalRowIndex, e)
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                            onRowClick(globalRowIndex, data, col.name)
                          }
                        }}
                        onDoubleClick={() => {
                          onRowDoubleClick(globalRowIndex, data, col.name)
                        }}
                      >
                        {isDefaultValue ? (
                          <span {...stylex.props(styles.defaultValue)}>DEFAULT</span>
                        ) : cellValue === null ? (
                          <span {...stylex.props(styles.defaultValue)}>null</span>
                        ) : cellValue === '' ? (
                          <span {...stylex.props(styles.emptyValue)}>(empty)</span>
                        ) : (
                          <HighlightedText text={String(cellValue)} filter={filter} />
                        )}
                        {isJson && cellValue !== null && cellValue !== undefined && (
                          <button
                            className={cn(styles.expandJSONButton, selectors.expandJSONButton)}
                            onClick={(e) => {
                              e.stopPropagation()
                              onExpandJson(cellValue, col.name, globalRowIndex)
                            }}
                            title="Expand JSON"
                          >
                            <Expand {...stylex.props(styles.expand)} />
                            <span {...stylex.props(styles.expandText)}>Expand</span>
                          </button>
                        )}
                      </div>
                    )
                  })}
                  {/* Filler cell with pin indicator */}
                  <div
                    {...stylex.props(styles.pinnedRowControls)}
                    onClick={(e) => {
                      onRowSelect(globalRowIndex, e)
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                        onRowClick(globalRowIndex, data, undefined)
                      }
                    }}
                  >
                    <Pin {...stylex.props(styles.pin)} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Virtualized body */}
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            minWidth: totalGridWidth,
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const displayRow = paginatedRows[virtualRow.index]
            const globalRowIndex = canonicalIndexMap.get(displayRow) ?? (pageStartIndex + virtualRow.index + 1)
            const { data, status, originalData } = displayRow
            const isSelected = selectedIndices.has(globalRowIndex) || selectedRowIndex === globalRowIndex
            const isStagedInsert = status === 'staged-insert'

            const rowClassName = stylex.props(styles.virtualRow, rowStyle(status, isSelected, styles.normalRow)).className

            return (
              <div
                key={virtualRow.index}
                className={rowClassName}
                style={{
                  height: `${ROW_HEIGHT}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                  display: 'grid',
                  gridTemplateColumns: `${gridTemplateColumns} 1fr`,
                }}
                onContextMenu={(e) => handleContextMenu(e, globalRowIndex, status)}
                onMouseEnter={() => onRowHover(globalRowIndex)}
                onMouseLeave={() => onRowHover(null)}
              >
                {result.columns.map((col) => {
                  const isJson = isJsonType(col.type)
                  const cellValue = data[col.name]
                  const isOverridden = status === 'staged-update' && originalData && originalData[col.name] !== cellValue
                  const isDefaultValue = isStagedInsert && cellValue === undefined
                  return (
                    <div
                      key={col.name}
                      className={cn(styles.cell, selectors.cell, isOverridden && styles.overriddenValue)}
                      onClick={(e) => {
                        onRowSelect(globalRowIndex, e)
                        // Regular click also opens detail panel
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                          onRowClick(globalRowIndex, data, col.name)
                        }
                      }}
                      onDoubleClick={() => {
                        onRowDoubleClick(globalRowIndex, data, col.name)
                      }}
                    >
                      {isDefaultValue ? (
                        <span {...stylex.props(styles.defaultValue)}>DEFAULT</span>
                      ) : cellValue === null ? (
                        <span {...stylex.props(styles.defaultValue)}>null</span>
                      ) : cellValue === '' ? (
                        <span {...stylex.props(styles.emptyValue)}>(empty)</span>
                      ) : (
                        <HighlightedText text={String(cellValue)} filter={filter} />
                      )}
                      {isJson && cellValue !== null && cellValue !== undefined && (
                        <button
                          className={cn(styles.expandJSONButton, selectors.expandJSONButton)}
                          onClick={(e) => {
                            e.stopPropagation()
                            onExpandJson(cellValue, col.name, globalRowIndex)
                          }}
                          title="Expand JSON"
                        >
                          <Expand {...stylex.props(styles.expand)} />
                          <span {...stylex.props(styles.expandText)}>Expand</span>
                        </button>
                      )}
                    </div>
                  )
                })}
                {/* Filler cell for remaining row width - makes entire row clickable */}
                <div
                  {...stylex.props(styles.rowTarget)}
                  onClick={(e) => {
                    onRowSelect(globalRowIndex, e)
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                      onRowClick(globalRowIndex, data, undefined)
                    }
                  }}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer: Status bar with pagination */}
      <div {...stylex.props(styles.footer)}>
        {/* Left: Execution time */}
        <div {...stylex.props(styles.expandText)}>
          Executed in {result.executionTime >= 1000
            ? `${(result.executionTime / 1000).toFixed(1)}s`
            : `${result.executionTime}ms`}
        </div>

        {/* Right: Row count + Pagination */}
        <div {...stylex.props(styles.footerControls)}>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
          <span {...stylex.props(styles.expandText)}>
            {pinnedItems.length > 0 && `${pinnedItems.length} pinned · `}
            {isFiltered
              ? `${normalRowCount.toLocaleString()} of ${result.rows.length.toLocaleString()} rows`
              : `${displayRows.length.toLocaleString()} rows`}
          </span>
        </div>
      </div>

      {/* Context menu */}
      {contextMenu && (
        <div
          className={stylex.props(styles.contextMenu).className}
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {/* Pin/Unpin option */}
          {allDisplayRows[contextMenu.rowIndex - 1]?.pinned ? (
            <button
              {...stylex.props(styles.menuAction)}
              onClick={handleUnpinFromContextMenu}
            >
              <span {...stylex.props(styles.fill)}>Unpin {selectedIndices.size > 1 ? `${selectedIndices.size} rows` : 'row'}</span>
              <span {...stylex.props(styles.spaceText)}>Space</span>
            </button>
          ) : (
            <button
              {...stylex.props(styles.menuAction)}
              onClick={handlePinFromContextMenu}
            >
              <span {...stylex.props(styles.fill)}>Pin {selectedIndices.size > 1 ? `${selectedIndices.size} rows` : 'row'}</span>
              <span {...stylex.props(styles.spaceText)}>Space</span>
            </button>
          )}

          {/* Duplicate option - only for single normal rows with write permission */}
          {hasWrite && selectedIndices.size === 1 && contextMenu.rowStatus === 'normal' && (
            <button
              {...stylex.props(styles.duplicateRowButton)}
              onClick={handleDuplicateFromContextMenu}
            >
              Duplicate row
            </button>
          )}

          {/* Delete option - only for normal rows with write permission */}
          {hasWrite && contextMenu.rowStatus === 'normal' && (
            <button
              {...stylex.props(styles.duplicateRowButton)}
              onClick={handleDeleteFromContextMenu}
            >
              Delete {selectedIndices.size > 1 ? `${selectedIndices.size} rows` : 'row'}
            </button>
          )}

          {/* Discard option - only for staged rows (user already had write permission to stage) */}
          {contextMenu.rowStatus !== 'normal' && (
            <button
              {...stylex.props(styles.discardButton)}
              onClick={handleDiscardFromContextMenu}
            >
              Discard {selectedIndices.size > 1 ? `${selectedIndices.size} changes` : 'change'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function QueryResults({
  resultTabs,
  onRowsChange,
  activeResultTabId,
  onResultTabChange,
  isExecuting,
  isCancelling,
  cancelFailed,
  executingPid,
  onCancelQuery,
  target,
  onRefreshQuery,
}: QueryResultsProps) {
  const { hasWrite: canWrite, hasExport } = useConnectionPermissions(target.connectionId)
  const { copyResult, onCopyCapture, onCutCapture } = resultClipboard(hasExport)
  const [filterInput, setFilterInput] = useState('')
  const [debouncedFilter, setDebouncedFilter] = useState('')
  const [elapsedTime, setElapsedTime] = useState(0)
  const [selectedRow, setSelectedRow] = useState<{
    displayRow: DisplayRow | null  // null for pending new rows not yet in displayRows
    data: Record<string, unknown>
    column?: string
  } | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [jsonModal, setJsonModal] = useState<{
    value: unknown
    columnName: string
    rowIndex: number
  } | null>(null)
  const [hoveredRowIndex, setHoveredRowIndex] = useState<number | null>(null)
  const [isEditingRow, setIsEditingRow] = useState(false)
  const [autoEditColumn, setAutoEditColumn] = useState<string | null>(null)
  const [pendingNewRow, setPendingNewRow] = useState<Record<string, unknown> | null>(null)

  const activeResult = resultTabs.find(rt => rt.id === activeResultTabId)
  const isCommitting = !!activeResult?.isCommitting
  const hasWrite = canWrite && !isCommitting
  const displayRows = useMemo<DisplayRow[]>(() => activeResult?.displayRows ??
    activeResult?.result.rows.map(data => ({ data, status: 'normal' })) ?? [], [activeResult])
  const setDisplayRows = useCallback((update: (rows: DisplayRow[]) => DisplayRow[]) => {
    if (activeResultTabId) onRowsChange(activeResultTabId, update)
  }, [activeResultTabId, onRowsChange])

  // Debounce filter input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFilter(filterInput)
    }, 300)
    return () => clearTimeout(timer)
  }, [filterInput])

  // Clear UI state when active result changes (but not displayRows — those are per-tab)
  useEffect(() => {
    setSelectedRow(null)
    setDrawerOpen(false)
    setIsEditingRow(false)
    setAutoEditColumn(null)
    setPendingNewRow(null)
    setSort(null)
  }, [activeResultTabId])

  // Exit edit mode when switching to a different row (but not for pending new rows)
  const prevSelectedRowRef = useRef<DisplayRow | null>(null)
  useEffect(() => {
    const currentRow = selectedRow?.displayRow ?? null
    const prevRow = prevSelectedRowRef.current

    // If row changed and we were on a different row before, exit edit mode
    // But skip this for pending new rows (add/duplicate) which should stay in edit mode
    if (prevRow !== null && currentRow !== null && prevRow !== currentRow && !pendingNewRow) {
      setIsEditingRow(false)
      setAutoEditColumn(null)
    }

    prevSelectedRowRef.current = currentRow
  }, [selectedRow?.displayRow, pendingNewRow])

  // Space key to toggle pin on selected or hovered row
  useKeyboardShortcut(
    'toggle-row-pin',
    ' ',
    () => {
      const targetIndex = selectedCanonicalIndex ?? hoveredRowIndex
      if (targetIndex === null) return
      const row = displayRows[targetIndex - 1]
      if (!row) return
      if (row.pinned) {
        handleUnpinRows([targetIndex])
      } else {
        handlePinRows([targetIndex])
      }
    },
    { when: () => (selectedRow !== null || hoveredRowIndex !== null) && !isEditingRow }
  )

  useEffect(() => {
    if (!isExecuting) {
      setElapsedTime(0)
      return
    }

    // Stop updating when cancelling
    if (isCancelling) {
      return
    }

    const startTime = Date.now() - elapsedTime * 1000 // Preserve current elapsed time
    const interval = setInterval(() => {
      setElapsedTime((Date.now() - startTime) / 1000)
    }, 100)

    return () => clearInterval(interval)
  }, [isExecuting, isCancelling])

  // Check if this is an EXPLAIN result (read-only, no row interaction)
  const isExplainResult = useMemo(() => {
    if (!activeResult?.sql) return false
    const trimmed = activeResult.sql.trim().toUpperCase()
    return trimmed.startsWith('EXPLAIN')
  }, [activeResult?.sql])

  // Apply text filter to displayRows (filter does not apply to the pinned area)
  const filteredDisplayRows = useMemo(() => {
    if (!debouncedFilter || !activeResult) return displayRows
    const lowerFilter = debouncedFilter.toLowerCase()
    return displayRows.filter((displayRow) =>
      activeResult.result.columns.some((col) => {
        const value = displayRow.data[col.name]
        if (value === null) return false
        return String(value).toLowerCase().includes(lowerFilter)
      })
    )
  }, [displayRows, debouncedFilter, activeResult])

  const [sort, setSort] = useState<SortState>(null)

  const visualRows = useMemo(() => {
    if (!sort || !activeResult) return filteredDisplayRows
    const col = sort.column
    const dir = sort.direction === 'asc' ? 1 : -1
    const colMeta = activeResult.result.columns.find(c => c.name === col)
    const pgType = colMeta?.type?.toLowerCase().replace(/\(.*\)/, '') ?? ''

    const isNumeric = /^(int[248]?|smallint|bigint|float[48]?|real|double precision|numeric|decimal|oid|serial|bigserial|smallserial)$/.test(pgType)
    const isBool = pgType === 'bool' || pgType === 'boolean'
    const isDate = /^(date|timestamp|timestamptz|timestamp with(out)? time zone|time|timetz)$/.test(pgType)

    return [...filteredDisplayRows].sort((a, b) => {
      const av = a.data[col]
      const bv = b.data[col]
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1

      if (isNumeric) return (Number(av) - Number(bv)) * dir
      if (isBool) return ((av === true ? 1 : 0) - (bv === true ? 1 : 0)) * dir
      if (isDate) {
        const ta = new Date(String(av)).getTime()
        const tb = new Date(String(bv)).getTime()
        if (!isNaN(ta) && !isNaN(tb)) return (ta - tb) * dir
      }
      return String(av).localeCompare(String(bv)) * dir
    })
  }, [filteredDisplayRows, sort, activeResult])

  const canonicalIndexMap = useMemo(() => {
    const map = new Map<DisplayRow, number>()
    displayRows.forEach((row, idx) => map.set(row, idx + 1))
    return map
  }, [displayRows])

  const visualIndexMap = useMemo(() => {
    const map = new Map<DisplayRow, number>()
    visualRows.forEach((row, idx) => map.set(row, idx + 1))
    return map
  }, [visualRows])

  const selectedVisualIndex = selectedRow?.displayRow
    ? (visualIndexMap.get(selectedRow.displayRow) ?? null)
    : null

  const selectedCanonicalIndex = selectedRow?.displayRow
    ? (canonicalIndexMap.get(selectedRow.displayRow) ?? null)
    : null

  // Staged changes modal
  const [previewModalOpen, setPreviewModalOpen] = useState(false)
  const executeSQL = useExecuteSQL()

  // Compute staged changes from displayRows for SQL generation
  const stagedChanges = useMemo((): StagedChange[] => {
    if (!activeResult) return []
    const columns = activeResult.result.columns
    const changes: StagedChange[] = []

    // Group by change type
    const deletes: { row: Record<string, unknown>; index: number }[] = []
    const updates: { row: Record<string, unknown>; original: Record<string, unknown>; index: number }[] = []
    const inserts: { row: Record<string, unknown> }[] = []

    displayRows.forEach((displayRow, idx) => {
      if (displayRow.status === 'staged-delete') {
        deletes.push({ row: displayRow.data, index: idx + 1 })
      } else if (displayRow.status === 'staged-update' && displayRow.originalData) {
        updates.push({ row: displayRow.data, original: displayRow.originalData, index: idx + 1 })
      } else if (displayRow.status === 'staged-insert') {
        inserts.push({ row: displayRow.data })
      }
    })

    // Create delete change
    if (deletes.length > 0) {
      const tableName = columns[0]?.tableName || ''
      const schemaName = columns[0]?.schemaName || ''
      const pkColumns = columns.filter(c => c.isPrimaryKey)
      changes.push({
        id: 'delete',
        type: 'delete',
        tables: [{
          tableName,
          schemaName,
          primaryKeyColumns: pkColumns.map(c => c.name),
          rows: deletes.map(d => {
            const pk: Record<string, unknown> = {}
            pkColumns.forEach(c => { pk[c.name] = d.row[c.name] })
            return pk
          }),
        }],
        rowCount: deletes.length,
        createdAt: new Date(),
        rowIndices: deletes.map(d => d.index),
      })
    }

    // Create update change
    if (updates.length > 0) {
      const tableName = columns[0]?.tableName || ''
      const schemaName = columns[0]?.schemaName || ''
      const pkColumns = columns.filter(c => c.isPrimaryKey)
      changes.push({
        id: 'update',
        type: 'update',
        tables: [{
          tableName,
          schemaName,
          primaryKeyColumns: pkColumns.map(c => c.name),
          rows: updates.map(u => {
            // Only include changed columns + primary keys for WHERE
            const changed: Record<string, unknown> = {}
            columns.forEach(c => {
              if (c.isPrimaryKey) {
                changed[c.name] = u.original[c.name] // Use original PK for WHERE
              } else if (u.row[c.name] !== u.original[c.name]) {
                changed[c.name] = u.row[c.name]
              }
            })
            return changed
          }),
        }],
        rowCount: updates.length,
        createdAt: new Date(),
        originalRows: updates.map(u => {
          const pk: Record<string, unknown> = {}
          pkColumns.forEach(c => { pk[c.name] = u.original[c.name] })
          return pk
        }),
        rowIndices: updates.map(u => u.index),
      })
    }

    // Create insert change
    if (inserts.length > 0) {
      const tableName = columns[0]?.tableName || ''
      const schemaName = columns[0]?.schemaName || ''
      changes.push({
        id: 'insert',
        type: 'insert',
        tables: [{
          tableName,
          schemaName,
          primaryKeyColumns: [],
          rows: inserts.map(i => i.row),
        }],
        rowCount: inserts.length,
        createdAt: new Date(),
      })
    }

    return changes
  }, [displayRows, activeResult])

  // Count total SQL statements
  const statementCount = useMemo(() => {
    return stagedChanges.reduce((count, change) => {
      let sql = ''
      if (change.type === 'delete') sql = generateDeleteSQL(change)
      else if (change.type === 'update') sql = generateUpdateSQL(change)
      else if (change.type === 'insert') sql = generateInsertSQL(change)
      return count + (sql.match(/;/g) || []).length
    }, 0)
  }, [stagedChanges])

  // Check if there are any staged changes
  const hasStagedChanges = displayRows.some(r => isStaged(r.status))

  // Row selection - define first with a ref to allow callback to call clearSelection
  const selectionRef = useRef<ReturnType<typeof useRowSelection> | null>(null)

  const handleDeleteSelection = useCallback((indices: number[]) => {
    const indexSet = new Set(indices.map(i => i - 1)) // Convert to 0-based
    setDisplayRows(prev => prev.map((row, idx) =>
      indexSet.has(idx) && row.status === 'normal' ? { ...row, status: 'staged-delete' as RowStatus } : row
    ))
    selectionRef.current?.clearSelection()
  }, [setDisplayRows])

  const handleDiscardSelection = useCallback((indices: number[]) => {
    const indexSet = new Set(indices.map(i => i - 1)) // Convert to 0-based
    setDisplayRows(prev => prev
      .filter((row, idx) => {
        // Remove staged-insert rows
        if (indexSet.has(idx) && row.status === 'staged-insert') return false
        return true
      })
      .map((row, idx) => {
        if (!indexSet.has(idx)) return row
        // Revert staged-delete and staged-update rows
        if (row.status === 'staged-delete') return { ...row, status: 'normal' as RowStatus }
        if (row.status === 'staged-update') return { data: row.originalData!, status: 'normal' as RowStatus, pinned: row.pinned }
        return row
      })
    )
    selectionRef.current?.clearSelection()
  }, [setDisplayRows])

  const handlePinRows = useCallback((indices: number[]) => {
    const indexSet = new Set(indices.map(i => i - 1))
    setDisplayRows(prev => prev.map((row, idx) =>
      indexSet.has(idx) ? { ...row, pinned: true } : row
    ))
    selectionRef.current?.clearSelection()
  }, [setDisplayRows])

  const handleUnpinRows = useCallback((indices: number[]) => {
    const indexSet = new Set(indices.map(i => i - 1))
    setDisplayRows(prev => prev.map((row, idx) =>
      indexSet.has(idx) ? { ...row, pinned: false } : row
    ))
    selectionRef.current?.clearSelection()
  }, [setDisplayRows])

  const handleSaveEdit = useCallback((updatedRow: Record<string, unknown>) => {
    if (!selectedRow) return

    // Handle pending new row (add or duplicate)
    if (pendingNewRow) {
      setDisplayRows(prev => [...prev, { data: updatedRow, status: 'staged-insert' }])
      setPendingNewRow(null)
      setSelectedRow(null)
      setDrawerOpen(false)
      setIsEditingRow(false)
      return
    }

    if (!selectedRow.displayRow) return
    const canonIdx = canonicalIndexMap.get(selectedRow.displayRow)
    if (canonIdx === undefined) return
    const row = displayRows[canonIdx - 1]
    if (!row) return

    const originalData = row.originalData || row.data
    setDisplayRows(prev => updateRow(prev, canonIdx - 1, { data: updatedRow, status: 'staged-update', originalData }))
    setIsEditingRow(false)
  }, [selectedRow, displayRows, pendingNewRow, canonicalIndexMap, setDisplayRows])

  const handleDuplicateSelection = useCallback((indices: number[]) => {
    if (!activeResult || indices.length !== 1) return
    const source = displayRows[indices[0] - 1]
    if (!source) return

    // Copy values, leave PK empty for user to fill (use DEFAULT if available)
    const newData: Record<string, unknown> = {}
    for (const col of activeResult.result.columns) {
      newData[col.name] = col.isPrimaryKey
        ? (col.hasDefault ? undefined : '')
        : source.data[col.name]
    }

    // Find first focusable column (PK columns have '' which renders an input)
    const firstFocusableCol = activeResult.result.columns.find(col => col.isPrimaryKey)
      ?? activeResult.result.columns[0]

    setPendingNewRow(newData)
    setSelectedRow({ displayRow: null, data: newData })
    setDrawerOpen(true)
    setIsEditingRow(true)
    setAutoEditColumn(firstFocusableCol?.name ?? null)
    selectionRef.current?.clearSelection()
  }, [activeResult, displayRows])

  const handleAddRow = useCallback(() => {
    if (!activeResult) return

    // Create new row with defaults: undefined for columns with defaults, empty for PKs
    const newData: Record<string, unknown> = {}
    for (const col of activeResult.result.columns) {
      newData[col.name] = col.hasDefault ? undefined : (col.isPrimaryKey ? '' : null)
    }

    // Find first focusable column (one that won't render as "DEFAULT" div)
    // Columns with hasDefault get undefined value which renders as non-focusable div
    const firstFocusableCol = activeResult.result.columns.find(col => !col.hasDefault || col.isPrimaryKey)
      ?? activeResult.result.columns[0]

    setPendingNewRow(newData)
    setSelectedRow({ displayRow: null, data: newData })
    setDrawerOpen(true)
    setIsEditingRow(true)
    setAutoEditColumn(firstFocusableCol?.name ?? null)
    selectionRef.current?.clearSelection()
  }, [activeResult])

  const selection = useRowSelection({
    totalRows: displayRows.length,
    onDelete: hasWrite ? handleDeleteSelection : undefined,
  })

  // Keep ref updated
  selectionRef.current = selection

  // Row navigation: j/ArrowDown = next, k/ArrowUp = previous
  const selectRowByCanonicalIndex = useCallback((index: number) => {
    const row = displayRows[index - 1]
    if (!row) return
    setSelectedRow({ displayRow: row, data: row.data })
    selection.handleRowClick(index, { shiftKey: false, metaKey: false, ctrlKey: false })
  }, [displayRows, selection])

  useKeyboardShortcut(
    'row-nav-prev',
    ['k', 'ArrowUp'],
    () => {
      if (selectedRow) {
        handlePreviousRow()
      } else if (hoveredRowIndex !== null) {
        selectRowByCanonicalIndex(hoveredRowIndex)
      }
    },
    { when: () => (selectedRow !== null || hoveredRowIndex !== null) && !isEditingRow }
  )

  useKeyboardShortcut(
    'row-nav-next',
    ['j', 'ArrowDown'],
    () => {
      if (selectedRow) {
        handleNextRow()
      } else if (hoveredRowIndex !== null) {
        selectRowByCanonicalIndex(hoveredRowIndex)
      }
    },
    { when: () => (selectedRow !== null || hoveredRowIndex !== null) && !isEditingRow }
  )

  // Execute all staged changes
  const handleExecuteAll = useCallback(async () => {
    if (!activeResult || activeResult.isCommitting) return
    const statements = stagedChanges
      .map(change =>
        change.type === 'delete' ? generateDeleteSQL(change)
        : change.type === 'update' ? generateUpdateSQL(change)
        : generateInsertSQL(change)
      )
      .filter(Boolean)

    if (statements.length === 0) return

    const sql = statements.join('\n')
    onRowsChange(activeResult.id, 'commit')
    try {
      const result = await executeSQL.mutateAsync({ target, sql })
      if (result.error) throw new Error(result.error)
    } catch (error) {
      onRowsChange(activeResult.id, 'failure')
      throw error
    }

    onRowsChange(activeResult.id, 'success')
    if (activeResult.sql) onRefreshQuery?.(activeResult.sql)
  }, [stagedChanges, executeSQL, target, activeResult, onRefreshQuery, onRowsChange])

  // Discard all staged changes
  const handleDiscardAll = useCallback(() => {
    setDisplayRows(prev => prev
      .filter(r => r.status !== 'staged-insert')
      .map(r => {
        if (r.status === 'staged-delete') return { data: r.data, status: 'normal' as RowStatus, pinned: r.pinned }
        if (r.status === 'staged-update') return { data: r.originalData!, status: 'normal' as RowStatus, pinned: r.pinned }
        return r
      })
    )
  }, [setDisplayRows])

  const handleSaveJsonModal = useCallback((newValue: string) => {
    if (!jsonModal) return

    // Validate JSON and store as compact string for consistency with DB format
    let valueToStore: string
    try {
      const parsed = JSON.parse(newValue)
      // Store as compact JSON string (no extra whitespace)
      valueToStore = JSON.stringify(parsed)
    } catch {
      // If not valid JSON, store as-is
      valueToStore = newValue
    }

    // Handle pending new row
    if (pendingNewRow) {
      const updatedData = { ...pendingNewRow, [jsonModal.columnName]: valueToStore }
      setPendingNewRow(updatedData)
      if (selectedRow) {
        setSelectedRow({ ...selectedRow, data: updatedData })
      }
      return
    }

    const idx = jsonModal.rowIndex - 1
    const row = displayRows[idx]
    if (!row) return

    const updatedData = { ...row.data, [jsonModal.columnName]: valueToStore }

    if (row.status === 'staged-insert') {
      setDisplayRows(prev => updateRow(prev, idx, { data: updatedData }))
    } else {
      const originalData = row.originalData || row.data
      setDisplayRows(prev => updateRow(prev, idx, { data: updatedData, status: 'staged-update', originalData }))
    }

    // Update selectedRow data if it's the same row
    if (selectedRow && selectedRow.displayRow === row) {
      setSelectedRow({ ...selectedRow, data: updatedData })
    }
  }, [jsonModal, displayRows, selectedRow, pendingNewRow, setDisplayRows])

  const handleRowClick = useCallback((rowIndex: number, row: Record<string, unknown>, column?: string) => {
    // Don't open detail panel for EXPLAIN results
    if (isExplainResult) return
    const dr = displayRows[rowIndex - 1]
    if (!dr) return
    setSelectedRow({ displayRow: dr, data: row, column })
    setDrawerOpen(true)
  }, [isExplainResult, displayRows])

  const handleRowDoubleClick = useCallback((rowIndex: number, row: Record<string, unknown>, column: string) => {
    // Don't do anything for EXPLAIN results
    if (isExplainResult) return
    const dr = displayRows[rowIndex - 1]
    if (!dr) return
    // Check if row is already staged or user lacks write permission - if so, don't auto-enter edit mode
    if (!hasWrite || dr.status !== 'normal') {
      // Just open the panel normally, don't enter edit mode
      setSelectedRow({ displayRow: dr, data: row, column })
      setDrawerOpen(true)
      return
    }
    // Open panel, enter edit mode, and set column to focus
    setSelectedRow({ displayRow: dr, data: row, column })
    setDrawerOpen(true)
    setIsEditingRow(true)
    setAutoEditColumn(column)
  }, [displayRows, hasWrite, isExplainResult])

  const handleClosePanel = useCallback(() => {
    // If closing a pending new row, discard it
    if (pendingNewRow) {
      setPendingNewRow(null)
      setSelectedRow(null)
      setIsEditingRow(false)
      setAutoEditColumn(null)
    }
    setDrawerOpen(false)
  }, [pendingNewRow])

  const handleExpandJson = useCallback((value: unknown, columnName: string, rowIndex: number) => {
    setJsonModal({ value, columnName, rowIndex })
  }, [])

  const handleCloseJsonModal = useCallback(() => {
    setJsonModal(null)
  }, [])

  const handlePreviousRow = useCallback(() => {
    if (!selectedRow || selectedVisualIndex === null || selectedVisualIndex <= 1) return
    const prev = visualRows[selectedVisualIndex - 2]
    if (prev) {
      setSelectedRow({ displayRow: prev, data: prev.data })
      const canonIdx = canonicalIndexMap.get(prev)
      if (canonIdx !== undefined) selection.handleRowClick(canonIdx, { shiftKey: false, metaKey: false, ctrlKey: false })
    }
  }, [selectedRow, selectedVisualIndex, visualRows, canonicalIndexMap, selection])

  const handleNextRow = useCallback(() => {
    if (!selectedRow || selectedVisualIndex === null || selectedVisualIndex >= visualRows.length) return
    const next = visualRows[selectedVisualIndex]
    if (next) {
      setSelectedRow({ displayRow: next, data: next.data })
      const canonIdx = canonicalIndexMap.get(next)
      if (canonIdx !== undefined) selection.handleRowClick(canonIdx, { shiftKey: false, metaKey: false, ctrlKey: false })
    }
  }, [selectedRow, selectedVisualIndex, visualRows, canonicalIndexMap, selection])

  const handleCopyAsMarkdown = useCallback(async () => {
    if (!copyResult || !activeResult) return
    const rows = displayRows.filter(r => r.status === 'normal').map(r => r.data)
    await copyResult(serializeExport(activeResult.result.columns, rows, 'markdown').trimEnd())
  }, [activeResult, displayRows, copyResult])

  const handleExport = useCallback((format: ExportFormat) => {
    if (!activeResult) return

    const now = new Date()
    const timestamp = now.toISOString().slice(0, 19).replace(/[-:T]/g, (m) => (m === 'T' ? '-' : ''))
    const exportFormat = EXPORT_FORMATS.find((item) => item.value === format)
    if (!exportFormat) return
    const filename = `export-${timestamp}.${exportFormat.extension}`

    const rows = displayRows.filter(r => r.status === 'normal').map(r => r.data)
    exportRows(activeResult.result.columns, rows, filename, format)

    queryClient.auditExport({
      ...target,
      sql: activeResult.sql || '',
      rowCount: rows.length,
      format,
    }).catch(() => {})
  }, [activeResult, displayRows, target])

  const executingContent = isExecuting && (
    <>
      <Spinner {...stylex.props(styles.spinner)} />
      <div {...stylex.props(styles.hint)}>
        Executing query...{elapsedTime >= 1 && ` (${elapsedTime.toFixed(1)}s)`}
        {executingPid && <span {...stylex.props(styles.processId)}>PID {executingPid}</span>}
      </div>
      {elapsedTime >= 1 && onCancelQuery && (
        <Button
          variant="outline"
          size="sm"
          onClick={onCancelQuery}
          disabled={isCancelling}
          xstyle={styles.button3}
        >
          <X {...stylex.props(styles.x)} />
          {isCancelling ? 'Cancelling...' : cancelFailed ? 'Retry cancellation' : 'Cancel'}
        </Button>
      )}
    </>
  )

  if (isExecuting && resultTabs.length === 0) {
    return (
      <div {...stylex.props(styles.executingContentBlock)}>
        {executingContent}
      </div>
    )
  }

  if (!isExecuting && resultTabs.length === 0) {
    return (
      <div {...stylex.props(styles.emptyResults)}>
        <Table2 size={24} />
        <span>Run a query to see results</span>
      </div>
    )
  }

  return (
    <div
      {...stylex.props(styles.panel)}
      onCopyCapture={onCopyCapture}
      onCutCapture={onCutCapture}
    >
      {isExecuting && (
        <div {...stylex.props(styles.executingContentBlock2)}>
          {executingContent}
        </div>
      )}
      {/* Staged changes buttons - above tabs */}
      {hasStagedChanges && !isCommitting && (
        <div {...stylex.props(styles.stagedChanges)}>
          <button
            {...stylex.props(styles.discardButton2)}
            onClick={handleDiscardAll}
          >
            Discard
          </button>
          <button
            {...stylex.props(styles.previewChangesButton)}
            onClick={() => setPreviewModalOpen(true)}
          >
            Preview changes
            <span {...stylex.props(styles.statementCountText)}>
              {statementCount}
            </span>
          </button>
        </div>
      )}
      <div {...stylex.props(styles.toolbar)}>
        <TabBar
          tabs={resultTabs.map((rt) => ({
            id: rt.id,
            label: rt.title,
            xstyle: rt.result.error ? styles.errorText : undefined,
          }))}
          activeTabId={activeResultTabId}
          onTabSelect={onResultTabChange}
          xstyle={styles.flexible}
        />
        <div {...stylex.props(styles.actions)}>
          <SearchInput
            aria-label="Filter results"
            placeholder="Filter rows"
            value={filterInput}
            onChange={(e) => setFilterInput(e.target.value)}
            onClear={() => setFilterInput('')}
            size="sm"
            {...stylex.props(styles.searchInput)}
          />
          {hasWrite && !isExplainResult && (
            <Button
              variant="ghost"
              size="xs"
              onClick={handleAddRow}
              disabled={!activeResult || !!activeResult.result.error}
              title="Add row"
            >
              <Plus />
            </Button>
          )}
          {copyResult && (
            <Button
              variant="ghost"
              size="xs"
              onClick={handleCopyAsMarkdown}
              disabled={!activeResult || !!activeResult.result.error || activeResult.result.rows.length === 0}
              title="Copy as Markdown table"
            >
              <Clipboard />
            </Button>
          )}
          {hasExport && (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={!activeResult || !!activeResult.result.error || activeResult.result.rows.length === 0}
                    title="Export results"
                  >
                    <Download />
                  </Button>
                }
              />
              <MenuPopup align="end" side="bottom">
                {EXPORT_FORMATS.map((format) => (
                  <MenuItem key={format.value} onClick={() => handleExport(format.value)}>
                    {format.label}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
          )}
        </div>
      </div>
      <div {...stylex.props(styles.content)}>
        {isCommitting ? (
          <div {...stylex.props(styles.centered)}>
            <Spinner {...stylex.props(styles.icon16)} /> Saving changes…
          </div>
        ) : activeResult && (
          <ResultContent
            result={activeResult.result}
            filter={debouncedFilter}
            allDisplayRows={displayRows}
            displayRows={visualRows}
            canonicalIndexMap={canonicalIndexMap}
            selectedRowIndex={selectedCanonicalIndex}
            onRowClick={handleRowClick}
            onRowDoubleClick={handleRowDoubleClick}
            onExpandJson={handleExpandJson}
            selectedIndices={selection.selectedIndices}
            onRowSelect={(index, event) => {
              const isToggle = event.metaKey || event.ctrlKey

              if (isToggle) {
                // Cmd/Ctrl+click: toggle behavior
                const wasSelected = selection.selectedIndices.has(index)
                const isInDetailPanel = selectedCanonicalIndex === index

                if (wasSelected || isInDetailPanel) {
                  // Close detail panel if showing this row
                  if (isInDetailPanel) {
                    setSelectedRow(null)
                    setDrawerOpen(false)
                  }
                  // Remove from selection if it was selected
                  if (wasSelected) {
                    selection.handleRowClick(index, event)
                  }
                } else {
                  // Add to selection
                  selection.handleRowClick(index, event)
                }
              } else {
                // Regular click or shift+click: let useRowSelection handle it
                selection.handleRowClick(index, event)
              }
            }}
            onDeleteRows={handleDeleteSelection}
            onDuplicateRows={handleDuplicateSelection}
            onDiscardRows={handleDiscardSelection}
            onPinRows={handlePinRows}
            onUnpinRows={handleUnpinRows}
            onRowHover={setHoveredRowIndex}
            hasWrite={hasWrite}
            isExplainResult={isExplainResult}
            sort={sort}
            onSortChange={setSort}
          />
        )}
      </div>
      {selectedRow && activeResult && !isCommitting && !isExplainResult && (() => {
        // Handle pending new row (add or duplicate)
        if (pendingNewRow) {
          return (
            <RowDetailPanel
              copyResult={copyResult}
              row={selectedRow.data}
              columns={activeResult.result.columns}
              open={drawerOpen}
              onClose={handleClosePanel}
              onPrevious={() => {}}
              onNext={() => {}}
              hasPrevious={false}
              hasNext={false}
              scrollToColumn={selectedRow.column}
              currentIndex={visualRows.length + 1}
              totalCount={visualRows.length + 1}
              onExpandJson={(value, columnName) => {
                const ci = selectedCanonicalIndex
                if (ci !== null) handleExpandJson(value, columnName, ci)
              }}
              onEdit={undefined}
              isEditing={isEditingRow}
              onCancelEdit={handleClosePanel}
              onSaveEdit={handleSaveEdit}
              autoEditColumn={autoEditColumn}
              onAutoEditHandled={() => setAutoEditColumn(null)}
              onDelete={undefined}
              stagedType={undefined}
              stagedOverrides={undefined}
              onDiscardStaged={undefined}
              isNewRow={true}
            />
          )
        }

        const dr = selectedRow.displayRow
        if (!dr) return null
        const canonIdx = canonicalIndexMap.get(dr)
        if (canonIdx === undefined) return null

        const { status, originalData } = dr
        const isStagedInsert = status === 'staged-insert'
        const visIdx = selectedVisualIndex

        // Map status to stagedType for RowDetailPanel
        const stagedType = status === 'staged-delete' ? 'delete'
          : status === 'staged-update' ? 'update'
          : status === 'staged-insert' ? 'insert'
          : undefined

        // Compute staged overrides for update rows
        const stagedOverrides = status === 'staged-update' && originalData
          ? Object.fromEntries(
              Object.entries(dr.data).filter(([key, val]) => originalData[key] !== val)
            )
          : undefined

        return (
          <RowDetailPanel
            copyResult={copyResult}
            row={dr.data}
            columns={activeResult.result.columns}
            open={drawerOpen}
            onClose={handleClosePanel}
            onPrevious={handlePreviousRow}
            onNext={handleNextRow}
            hasPrevious={visIdx !== null && visIdx > 1}
            hasNext={visIdx !== null && visIdx < visualRows.length}
            scrollToColumn={selectedRow.column}
            currentIndex={visIdx ?? 0}
            totalCount={visualRows.length}
            onExpandJson={(value, columnName) => handleExpandJson(value, columnName, canonIdx)}
            onEdit={hasWrite && !isStagedInsert ? () => setIsEditingRow(true) : undefined}
            isEditing={isEditingRow}
            onCancelEdit={() => {
              setIsEditingRow(false)
              setAutoEditColumn(null)
            }}
            onSaveEdit={handleSaveEdit}
            autoEditColumn={autoEditColumn}
            onAutoEditHandled={() => setAutoEditColumn(null)}
            onDelete={hasWrite && !isStagedInsert ? () => handleDeleteSelection([canonIdx]) : undefined}
            stagedType={stagedType}
            stagedOverrides={stagedOverrides}
            onDiscardStaged={() => {
              const idx0 = canonIdx - 1
              if (status === 'staged-insert') {
                setDisplayRows(prev => prev.filter((_, i) => i !== idx0))
                setSelectedRow(null)
                setDrawerOpen(false)
              } else if (status === 'staged-delete') {
                setDisplayRows(prev => updateRow(prev, idx0, { status: 'normal' }))
              } else if (status === 'staged-update') {
                setDisplayRows(prev => updateRow(prev, idx0, { data: originalData!, status: 'normal' }))
              }
            }}
            isNewRow={false}
          />
        )
      })()}
      {jsonModal && (
        <JsonExpandModal
          copyResult={copyResult}
          open={true}
          onClose={handleCloseJsonModal}
          value={jsonModal.value}
          columnName={jsonModal.columnName}
          onSave={hasWrite && !isExplainResult ? handleSaveJsonModal : undefined}
        />
      )}
      <StagedChangesModal
        copyResult={copyResult}
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        target={target}
        stagedChanges={stagedChanges}
        executingAll={isCommitting}
        onExecuteAll={handleExecuteAll}
      />
    </div>
  )
}
