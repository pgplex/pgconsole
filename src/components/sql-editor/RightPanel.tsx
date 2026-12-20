import * as stylex from '@stylexjs/stylex'
import { ListTree, MessageSquare, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { Chat } from './Chat'
import { ContextPanel } from './ContextPanel'
import type { SelectedObject } from './SQLEditorLayout'
import type { PanelTab } from './hooks/useEditorTabs'
import type { ObjectType } from './ObjectTree'

const styles = stylex.create({
  column: { flexShrink: 0, flexDirection: 'column' },
  rowOpen: { display: 'flex' },
  closed: { display: 'none' },
  surfaceOnClose: {
    position: 'absolute',
    insetBlock: '0',
    right: '0',
    zIndex: 20,
    maxWidth: '100%',
    backgroundColor: 'var(--color-white)',
    boxShadow: 'var(--shadow-popup)',
  },
  row: {
    height: '2.625rem',
    flexShrink: 0,
    paddingInline: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    backgroundColor: 'var(--color-gray-50)',
  },
  tabs: { display: 'flex', flex: '1 1 0%', alignSelf: 'stretch', gap: '0.25rem' },
  button: {
    display: 'flex',
    flex: '1 1 0%',
    gap: '0.375rem',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
  },
  active: {
    color: 'var(--foreground)',
    boxShadow: 'inset 0 -2px var(--muted-foreground)',
  },
  inactive: {
    color: {
      default: 'var(--muted-foreground)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--foreground)' },
    },
  },
  closeButton: {
    flexShrink: 0,
    padding: '0.25rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: {
      default: 'var(--muted-foreground)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--foreground)' },
    },
  },
  column2: { flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: '0' },
})

interface RightPanelProps {
  open: boolean
  onClose?: () => void
  width: number
  activeTab: PanelTab
  onActiveTabChange: (tab: PanelTab) => void
  target: DatabaseTarget
  selectedObject: SelectedObject | null
  onInsertSQL: (sql: string) => void
  onRunSQL: (sql: string) => void
  onViewSchema: (schema: string, name: string, objectType: ObjectType, args?: string) => void
  selectedSchema?: string
  initialPrompt?: { sql: string; action: 'explain' } | null
  onInitialPromptProcessed?: () => void
}

export function RightPanel({
  open,
  onClose,
  width,
  activeTab,
  onActiveTabChange,
  target,
  selectedObject,
  onInsertSQL,
  onRunSQL,
  onViewSchema,
  selectedSchema,
  initialPrompt,
  onInitialPromptProcessed,
}: RightPanelProps) {
  // Keep drafts and in-flight replies alive when a resize hides the panel.
  if (!open && activeTab !== 'chat') {
    return null
  }

  return (
    <div
      style={{ width }}
      className={cn(styles.column, open ? styles.rowOpen : styles.closed, onClose && styles.surfaceOnClose)}
    >
      <div {...stylex.props(styles.row)}>
        <div {...stylex.props(styles.tabs)}>
          {(['context', 'chat'] as const).map(tab => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => onActiveTabChange(tab)}
              className={cn(styles.button, activeTab === tab ? styles.active : styles.inactive)}
            >
              {tab === 'context' ? <ListTree size={15} /> : <MessageSquare size={15} />}
              {tab === 'context' ? 'Context' : 'Chat'}
            </button>
          ))}
        </div>
        {onClose && (
          <button type="button" {...stylex.props(styles.closeButton)} aria-label="Close panel" onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>
      <div {...stylex.props(styles.column2)}>
        {activeTab === 'context' ? (
          <ContextPanel target={target} selectedObject={selectedObject} onViewSchema={onViewSchema} />
        ) : (
          <Chat
            key={target.connectionId}
            target={target}
            onInsertSQL={onInsertSQL}
            onRunSQL={onRunSQL}
            selectedSchema={selectedSchema}
            initialPrompt={initialPrompt}
            onInitialPromptProcessed={onInitialPromptProcessed}
          />
        )}
      </div>
    </div>
  )
}
