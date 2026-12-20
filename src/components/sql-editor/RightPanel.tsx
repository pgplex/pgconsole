import type { DatabaseTarget } from '@/lib/database-target'
import { cn } from '@/lib/utils'
import { Chat } from './Chat'
import { ContextPanel } from './ContextPanel'
import type { SelectedObject } from './SQLEditorLayout'
import type { PanelTab } from './hooks/useEditorTabs'
import type { ObjectType } from './ObjectTree'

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
      className={cn(
        "shrink-0 flex-col",
        open ? "flex" : "hidden",
        onClose && "absolute inset-y-0 right-0 z-20 max-w-full bg-white shadow-lg",
      )}
    >
      <div className="h-8 shrink-0 px-2 flex items-center border-b border-gray-200 bg-gray-50">
        <div className="flex flex-1 justify-center gap-1">
          {(['context', 'chat'] as const).map(tab => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => onActiveTabChange(tab)}
              className={cn(
                "px-3 py-1 text-xs font-medium",
                activeTab === tab
                  ? "text-foreground border-b-2 border-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab === 'context' ? 'Context' : 'Chat'}
            </button>
          ))}
        </div>
        {onClose && (
          <button type="button" className="shrink-0 p-1 text-xs text-muted-foreground hover:text-foreground" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <div className="flex-1 flex flex-col min-h-0">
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
