import * as stylex from '@stylexjs/stylex'
import selectors from './EditorTabs.module.css'
import { cn } from '@/lib/utils'
import { X, FileCode, FolderOpen, Grid3x3, Eye, Layers, FunctionSquare, Code, PanelRight } from 'lucide-react'
import { useRef, useCallback, useState, useLayoutEffect } from 'react'
import { Button } from '../ui/button'
import { Menu, MenuPopup, MenuItem, MenuSeparator } from '../ui/menu'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import type { TabState, SchemaTab } from './hooks/useEditorTabs'
import type { ObjectType } from './ObjectTree'

const styles = stylex.create({
  tabList: { display: 'flex', alignItems: 'center', flex: '1 1 0%', minWidth: '0', overflowX: 'auto' },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    height: '2.625rem',
    paddingInline: '0.75rem',
    borderRightWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: 550,
    lineHeight: 'var(--line-height-sm)',
    minWidth: '5rem',
  },
  wideTab: { flexShrink: 0, maxWidth: '244px' },
  compactTab: { flexShrink: 0, maxWidth: '10rem' },
  activeTab: { boxShadow: 'inset 0 2px var(--muted-foreground)', backgroundColor: 'var(--color-white)', color: 'var(--color-gray-900)' },
  inactiveTab: {
    color: 'var(--color-gray-600)',
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-100)' },
    },
  },
  icon: { width: '0.875rem', height: '0.875rem', flexShrink: 0, color: 'var(--color-gray-500)' },
  nameText: { alignSelf: 'stretch', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 0%' },
  closeTab: {
    opacity: { default: 0, ':focus-visible': 1, '@media (pointer: coarse)': 1 },
    width: '1rem',
    height: '1rem',
    paddingInline: 0,
  },
  icon12: { width: '0.75rem', height: '0.75rem' },
  openSQLFileButton: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  icon16: { width: '1rem', height: '1rem' },
  muted: { color: 'var(--muted-foreground)' },
  panelToggle: { flexShrink: 0, marginInline: '0.25rem' },
  menuPopup: { whiteSpace: 'nowrap' },
})

function getSchemaTabIcon(objectType: ObjectType | undefined) {
  switch (objectType) {
    case 'view':
      return Eye
    case 'materialized_view':
      return Layers
    case 'function':
      return FunctionSquare
    case 'procedure':
      return Code
    case 'table':
    default:
      return Grid3x3
  }
}

interface EditorTabsProps {
  tabs: TabState[]
  activeTabId: string
  onTabSelect: (id: string) => void
  onTabClose: (id: string) => void
  onCloseOthers: (id: string) => void
  onCloseToRight: (id: string) => void
  onCloseAll: () => void
  onOpenFile: () => void
  rightPanelOpen?: boolean
  onRightPanelToggle?: () => void
}

export function EditorTabs({
  tabs,
  activeTabId,
  onTabSelect,
  onTabClose,
  onCloseOthers,
  onCloseToRight,
  onCloseAll,
  onOpenFile,
  rightPanelOpen,
  onRightPanelToggle,
}: EditorTabsProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [contextMenu, setContextMenu] = useState<{ tabId: string; x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    const list = scrollContainerRef.current
    if (!list) return
    list.querySelector('[data-active-tab]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeTabId, tabs.length])

  // Handle horizontal scrolling with mouse wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollContainerRef.current) {
      e.preventDefault()
      scrollContainerRef.current.scrollLeft += e.deltaY
    }
  }, [])

  const handleContextMenu = useCallback((e: React.MouseEvent, tabId: string) => {
    e.preventDefault()
    setContextMenu({ tabId, x: e.clientX, y: e.clientY })
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  const tabIndex = contextMenu ? tabs.findIndex(t => t.tab.id === contextMenu.tabId) : -1
  const isLastTab = tabIndex === tabs.length - 1

  return (
    <>
      <div
        ref={scrollContainerRef}
        className={cn(styles.tabList, selectors.tabList)}
        onWheel={handleWheel}
      >
        {tabs.map(({ tab }) => (
          <Tooltip key={tab.id}>
            <TooltipTrigger
              render={
                <div
                  className={cn(styles.tab, selectors.tab, tab.type === 'query' && /\.sql$/i.test(tab.name) ? styles.wideTab : styles.compactTab, activeTabId === tab.id ? styles.activeTab : styles.inactiveTab)}
                  data-active-tab={activeTabId === tab.id || undefined}
                  tabIndex={-1}
                  onClick={() => onTabSelect(tab.id)}
                  onMouseDown={(e) => {
                    if (e.button === 1) {
                      e.preventDefault()
                      onTabClose(tab.id)
                    }
                  }}
                  onContextMenu={(e) => handleContextMenu(e, tab.id)}
                >
                  {tab.type === 'schema' ? (
                    (() => {
                      const Icon = getSchemaTabIcon((tab as SchemaTab).objectType)
                      return <Icon {...stylex.props(styles.icon)} />
                    })()
                  ) : (
                    <FileCode {...stylex.props(styles.icon)} />
                  )}
                  <button type="button" aria-current={activeTabId === tab.id || undefined} {...stylex.props(styles.nameText)}>{tab.name}</button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Close ${tab.name}`}
                    xstyle={[styles.closeTab, selectors.closeTab]}
                    onClick={(e) => {
                      e.stopPropagation()
                      onTabClose(tab.id)
                    }}
                  >
                    <X {...stylex.props(styles.icon12)} />
                  </Button>
                </div>
              }
            />
            <TooltipContent side="bottom">{tab.name}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              xstyle={[styles.openSQLFileButton, selectors.openSQLFileButton]}
              aria-label="Open SQL file"
              aria-keyshortcuts={navigator.platform.includes('Mac') ? 'Meta+O' : 'Control+O'}
              onClick={onOpenFile}
            >
              <FolderOpen {...stylex.props(styles.icon16)} />
              <span className={selectors.openLabel}>Open SQL</span>
            </Button>
          }
        />
        <TooltipContent side="bottom">
          Open SQL file… <span {...stylex.props(styles.muted)}>{navigator.platform.includes('Mac') ? '⌘O' : 'Ctrl+O'}</span>
        </TooltipContent>
      </Tooltip>
      {onRightPanelToggle && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant={rightPanelOpen ? "secondary" : "ghost"}
                size="icon-sm"
                xstyle={styles.panelToggle}
                aria-label={rightPanelOpen ? 'Hide panel' : 'Show panel'}
                aria-expanded={rightPanelOpen}
                onClick={onRightPanelToggle}
              >
                <PanelRight {...stylex.props(styles.icon16)} />
              </Button>
            }
          />
          <TooltipContent side="bottom">
            {rightPanelOpen ? 'Hide panel' : 'Show panel'}
          </TooltipContent>
        </Tooltip>
      )}

      {/* Context Menu */}
      <Menu open={contextMenu !== null} onOpenChange={(open) => !open && closeContextMenu()}>
        <MenuPopup
          xstyle={styles.menuPopup}
          style={{
            position: 'fixed',
            left: contextMenu?.x ?? 0,
            top: contextMenu?.y ?? 0,
          }}
          side="bottom"
          align="start"
          sideOffset={0}
        >
          <MenuItem
            onClick={() => {
              if (contextMenu) onTabClose(contextMenu.tabId)
              closeContextMenu()
            }}
          >
            Close
          </MenuItem>
          <MenuItem
            onClick={() => {
              if (contextMenu) onCloseOthers(contextMenu.tabId)
              closeContextMenu()
            }}
            disabled={tabs.length <= 1}
          >
            Close Others
          </MenuItem>
          <MenuItem
            onClick={() => {
              if (contextMenu) onCloseToRight(contextMenu.tabId)
              closeContextMenu()
            }}
            disabled={isLastTab}
          >
            Close to the Right
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              onCloseAll()
              closeContextMenu()
            }}
          >
            Close All
          </MenuItem>
        </MenuPopup>
      </Menu>
    </>
  )
}
