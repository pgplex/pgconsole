import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './ObjectTree.module.css'
import { cn } from '@/lib/utils'
import { useContext, useState, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ChevronRight, Grid3x3, Eye, Info, Layers, FunctionSquare, Code } from 'lucide-react'
import { TableActionsContext } from './table-actions'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '../ui/collapsible'
import { ScrollArea } from '../ui/scroll-area'
import { ChevronRight as ChevronRightIcon } from 'lucide-react'
import type { SelectedObject } from './SQLEditorLayout'

const styles = stylex.create({
  mark: { backgroundColor: 'var(--color-yellow-200)', color: 'inherit' },
  collapsible: { marginTop: { default: '0.5rem', ':first-child': '0' } },
  collapsibleTrigger: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    width: '100%',
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    fontSize: 'var(--text-caption)',
    lineHeight: '1.25rem',
    fontWeight: 600,
    color: {
      default: 'var(--color-gray-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-700)' },
    },
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
  },
  chevronRight: {
    width: '0.75rem',
    height: '0.75rem',
    flexShrink: 0,
    transitionProperty: 'rotate',
    transitionTimingFunction: 'var(--ease-out)',
    transitionDuration: '150ms',
  },
  expanded: { rotate: '90deg' },
  icon14Fixed: { width: '0.875rem', height: '0.875rem', flexShrink: 0 },
  truncated: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  count: { marginLeft: 'auto', color: 'var(--muted-foreground)', fontSize: '0.75rem', fontWeight: 500, fontVariantNumeric: 'tabular-nums' },
  objects: {
    marginLeft: '0.875rem',
    marginTop: '0.125rem',
    borderLeftWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    paddingLeft: '0.5rem',
  },
  objectRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    width: '100%',
    paddingInline: '0.5rem',
    paddingBlock: '0.125rem',
    fontSize: '0.875rem',
    minHeight: '1.875rem',
    color: 'var(--color-gray-700)',
    borderRadius: 'var(--radius)',
    cursor: 'pointer',
  },
  selected: { backgroundColor: 'var(--sidebar-accent)', color: 'var(--foreground)', fontWeight: 550 },
  unselected: {
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  label: { textAlign: 'left', alignSelf: 'stretch', flex: '1 1 0%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  schemaInfo: {
    opacity: { default: 0, ':focus-visible': 1, '@media (any-pointer: coarse)': 1 },
    padding: '0.125rem',
    borderRadius: 'var(--radius)',
    color: {
      default: 'var(--color-gray-500)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-700)' },
    },
    width: { default: null, '@media (any-pointer: coarse)': '2.25rem' },
    height: { default: null, '@media (any-pointer: coarse)': '2.25rem' },
    display: { default: null, '@media (any-pointer: coarse)': 'grid' },
    placeItems: { default: null, '@media (any-pointer: coarse)': 'center' },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  icon14: { width: '0.875rem', height: '0.875rem' },
  menuPositioner: { position: 'fixed', zIndex: 50 },
  surface: {
    minWidth: '8rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--popover)',
    boxShadow: 'var(--shadow-popup)',
    padding: '0.25rem',
  },
  menuItem: {
    display: 'flex',
    width: '100%',
    minHeight: '1.75rem',
    cursor: 'default',
    userSelect: 'none',
    alignItems: 'center',
    gap: '0.5rem',
    borderRadius: 'var(--radius-sm)',
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    outlineStyle: 'none',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
    color: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent-foreground)' },
    },
  },
  labelButton: {
    display: 'flex',
    width: '100%',
    minHeight: '1.75rem',
    cursor: 'default',
    userSelect: 'none',
    alignItems: 'center',
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  relative: { position: 'relative' },
  submenuOpen: { backgroundColor: 'var(--accent)', color: 'var(--accent-foreground)' },
  quickSQLText: { whiteSpace: 'nowrap' },
  chevronRightIcon: { marginLeft: 'auto', width: '1rem', height: '1rem', opacity: 0.8 },
  surface3: {
    position: 'absolute',
    left: '100%',
    top: '0',
    marginLeft: '0',
    minWidth: '6rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--popover)',
    boxShadow: 'var(--shadow-popup)',
    padding: '0.25rem',
  },
  backdrop: { position: 'fixed', inset: '0', zIndex: 'calc(10 * -1)' },
  fill: { flex: '1 1 0%', minHeight: '4.5rem' },
  noMatches: { color: 'var(--muted-foreground)', padding: '1rem', fontSize: '0.875rem', textAlign: 'center' },
  tree: { paddingBlock: '0.25rem', paddingInline: '0.5rem' },
})

interface NamedObject {
  name: string
  arguments?: string // For functions/procedures to handle overloading
}

export type ObjectType = 'table' | 'view' | 'materialized_view' | 'function' | 'procedure'

interface ObjectTreeProps {
  tables: NamedObject[]
  views: NamedObject[]
  materializedViews: NamedObject[]
  functions: NamedObject[]
  procedures: NamedObject[]
  searchQuery: string
  selectedObject: SelectedObject | null
  onObjectSelect: (obj: SelectedObject | null) => void
  onObjectDoubleClick: (schema: string, objectName: string, objectType: ObjectType, args?: string) => void
  onViewSchema: (schema: string, objectName: string, objectType: ObjectType, args?: string) => void
  onGenerateSQL?: (schema: string, objectName: string, objectType: ObjectType, sqlType: 'select' | 'insert' | 'update' | 'delete' | 'create_table' | 'alter_add_column') => void
  schema: string
}

function highlightMatch(text: string, query: string) {
  if (!query) return text
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (index === -1) return text
  return (
    <>
      {text.slice(0, index)}
      <mark {...stylex.props(styles.mark)}>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  )
}

type ObjectSectionProps = Omit<ObjectTreeProps, 'tables' | 'views' | 'materializedViews' | 'functions' | 'procedures'> & {
  title: string
  icon: LucideIcon
  objects: NamedObject[]
  objectType: ObjectType
}

function ObjectSection({ title, icon: Icon, objects, searchQuery, selectedObject, onObjectSelect, onObjectDoubleClick, onViewSchema, onGenerateSQL, schema, objectType }: ObjectSectionProps) {
  const [sectionOpen, setSectionOpen] = useState(true)

  const filteredObjects = objects.filter((obj) =>
    obj.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (filteredObjects.length === 0 && searchQuery) return null

  return (
    <Collapsible open={sectionOpen} onOpenChange={setSectionOpen} xstyle={styles.collapsible}>
      <CollapsibleTrigger xstyle={styles.collapsibleTrigger}>
        <ChevronRight
          className={cn(styles.chevronRight, sectionOpen && styles.expanded)}
        />
        <Icon {...stylex.props(styles.icon14Fixed)} />
        <span {...stylex.props(styles.truncated)}>{title}</span>
        <span {...stylex.props(styles.count)}>{filteredObjects.length}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div {...stylex.props(styles.objects)}>
          {filteredObjects.map((obj) => {
            // For functions/procedures, include arguments in key and identity for overload support
            const objectKey = obj.arguments !== undefined ? `${obj.name}(${obj.arguments})` : obj.name
            const isSelected = selectedObject?.schema === schema &&
              selectedObject?.name === obj.name &&
              selectedObject?.type === objectType &&
              (obj.arguments === undefined || selectedObject?.arguments === obj.arguments)

            return (
              <ObjectItem
                key={objectKey}
                schema={schema}
                objectName={obj.name}
                searchQuery={searchQuery}
                isSelected={isSelected}
                onClick={() => {
                  onObjectSelect({ schema, name: obj.name, type: objectType, arguments: obj.arguments })
                }}
                onDoubleClick={() => onObjectDoubleClick(schema, obj.name, objectType, obj.arguments)}
                onViewSchema={() => onViewSchema(schema, obj.name, objectType, obj.arguments)}
                onGenerateSQL={onGenerateSQL ? (sqlType) => onGenerateSQL(schema, obj.name, objectType, sqlType) : undefined}
                objectType={objectType}
              />
            )
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function ObjectItem({
  schema,
  objectName,
  searchQuery,
  isSelected,
  onClick,
  onDoubleClick,
  onViewSchema,
  onGenerateSQL,
  objectType,
}: {
  schema: string
  objectName: string
  searchQuery: string
  isSelected: boolean
  onClick: () => void
  onDoubleClick: () => void
  onViewSchema: () => void
  onGenerateSQL?: (sqlType: 'select' | 'insert' | 'update' | 'delete' | 'create_table' | 'alter_add_column') => void
  objectType: ObjectType
}) {
  const isFunction = objectType === 'function' || objectType === 'procedure'
  const isTableLike = objectType === 'table' || objectType === 'view' || objectType === 'materialized_view'
  const { openImport, openExport } = useContext(TableActionsContext)
  const infoButton = useRef<HTMLButtonElement>(null)
  const isTable = objectType === 'table'
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const [submenuOpen, setSubmenuOpen] = useState(false)
  const closeTimeoutRef = useRef<number | null>(null)

  const handleSubmenuEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setSubmenuOpen(true)
  }

  const handleSubmenuLeave = () => {
    closeTimeoutRef.current = window.setTimeout(() => {
      setSubmenuOpen(false)
    }, 100)
  }

  const closeMenu = () => {
    setSubmenuOpen(false)
    setContextMenu(null)
  }

  return (
    <>
      <div
        className={cn(styles.objectRow, selectors.objectRow, isSelected ? styles.selected : styles.unselected)}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => {
          e.preventDefault()
          setContextMenu({ x: e.clientX, y: Math.max(0, Math.min(e.clientY, window.innerHeight - 180)) })
        }}
      >
        <button type="button" title={objectName} aria-current={isSelected || undefined} {...stylex.props(styles.label)}>
          {highlightMatch(objectName, searchQuery)}
        </button>
        <button
          type="button"
          className={cn(styles.schemaInfo, selectors.schemaInfo)}
          onClick={(e) => {
            e.stopPropagation()
            onViewSchema()
          }}
          ref={infoButton}
          title={isFunction ? "View definition" : "View schema"}
        >
          <Info {...stylex.props(styles.icon14)} />
        </button>
      </div>
      {contextMenu && (
        <div
          className={stylex.props(styles.menuPositioner).className}
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div
            {...stylex.props(styles.surface)}
            onMouseLeave={() => {
              if (!submenuOpen) {
                closeMenu()
              }
            }}
          >
            <button
              {...stylex.props(styles.menuItem)}
              onClick={() => {
                onDoubleClick()
                closeMenu()
              }}
            >
              {isFunction ? 'Edit Definition' : 'Select Rows'}
            </button>
            <button
              {...stylex.props(styles.menuItem)}
              onClick={() => {
                onViewSchema()
                closeMenu()
              }}
            >
              {isFunction ? 'View Definition' : 'View Schema'}
            </button>
            {isTable && ([['Import data…', openImport], ['Export data…', openExport]] as const).map(([label, open]) => open && (
              <button
                key={label}
                {...stylex.props(styles.labelButton)}
                onClick={() => {
                  if (infoButton.current) open(schema, objectName, infoButton.current)
                  closeMenu()
                }}
              >
                {label}
              </button>
            ))}
            {isTableLike && onGenerateSQL && (
              <>
                <div {...stylex.props(shared.menuSeparator)} />
                <div
                  {...stylex.props(styles.relative)}
                  onMouseEnter={handleSubmenuEnter}
                  onMouseLeave={handleSubmenuLeave}
                >
                  <button
                    className={cn(styles.menuItem, submenuOpen && styles.submenuOpen)}
                  >
                    <span {...stylex.props(styles.quickSQLText)}>Quick SQL</span>
                    <ChevronRightIcon {...stylex.props(styles.chevronRightIcon)} />
                  </button>
                  {submenuOpen && (
                    <div
                      {...stylex.props(styles.surface3)}
                      onMouseEnter={handleSubmenuEnter}
                      onMouseLeave={handleSubmenuLeave}
                    >
                      <button
                        {...stylex.props(styles.menuItem)}
                        onClick={() => {
                          onGenerateSQL('select')
                          closeMenu()
                        }}
                      >
                        SELECT
                      </button>
                      {isTable && (
                        <>
                          <button
                            {...stylex.props(styles.menuItem)}
                            onClick={() => {
                              onGenerateSQL('insert')
                              closeMenu()
                            }}
                          >
                            INSERT
                          </button>
                          <button
                            {...stylex.props(styles.menuItem)}
                            onClick={() => {
                              onGenerateSQL('update')
                              closeMenu()
                            }}
                          >
                            UPDATE
                          </button>
                          <button
                            {...stylex.props(styles.menuItem)}
                            onClick={() => {
                              onGenerateSQL('delete')
                              closeMenu()
                            }}
                          >
                            DELETE
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          {/* Invisible backdrop to close menu when clicking outside */}
          <div
            {...stylex.props(styles.backdrop)}
            onClick={closeMenu}
            onContextMenu={(e) => {
              e.preventDefault()
              closeMenu()
            }}
          />
        </div>
      )}
    </>
  )
}

export function ObjectTree(props: ObjectTreeProps) {
  const {
    tables,
    views,
    materializedViews,
    functions,
    procedures,
    searchQuery,
    selectedObject,
    onObjectSelect,
    onObjectDoubleClick,
    onViewSchema,
    onGenerateSQL,
    schema,
  } = props
  const shared = {
    searchQuery,
    selectedObject,
    onObjectSelect,
    onObjectDoubleClick,
    onViewSchema,
    onGenerateSQL,
    schema,
  }

  return (
    <ScrollArea xstyle={styles.fill}>
      <div {...stylex.props(styles.tree)}>
        {searchQuery && ![tables, views, materializedViews, functions, procedures].some(group =>
          group.some(obj => obj.name.toLowerCase().includes(searchQuery.toLowerCase()))
        ) && <p role="status" {...stylex.props(styles.noMatches)}>No matching objects</p>}
        <ObjectSection title="Tables" icon={Grid3x3} objects={tables} objectType="table" {...shared} />
        <ObjectSection title="Views" icon={Eye} objects={views} objectType="view" {...shared} />
        <ObjectSection title="Materialized views" icon={Layers} objects={materializedViews} objectType="materialized_view" {...shared} />
        <ObjectSection title="Functions" icon={FunctionSquare} objects={functions} objectType="function" {...shared} />
        <ObjectSection title="Procedures" icon={Code} objects={procedures} objectType="procedure" {...shared} />
      </div>
    </ScrollArea>
  )
}
