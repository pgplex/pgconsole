import { useNavigate } from 'react-router-dom'
import { ChevronDown, Database } from 'lucide-react'
import { Combobox, ComboboxTrigger, ComboboxPopup, ComboboxInput, ComboboxEmpty, ComboboxList, ComboboxItem } from '../ui/combobox'
import { buildEditorUrl } from '@/lib/url'
import type { DatabaseTarget } from '@/lib/database-target'

export function DatabaseSelector({ target, databases }: { target: DatabaseTarget; databases: string[] }) {
  const navigate = useNavigate()
  const value = databases.includes(target.database) ? target.database : null

  return (
    <Combobox
      items={databases}
      value={value}
      onValueChange={(database) => {
        if (database && database !== value) navigate(buildEditorUrl({ connectionId: target.connectionId, database }))
      }}
    >
      <ComboboxTrigger
        aria-label="Select database"
        className="flex h-7 w-full items-center gap-2 rounded-md border bg-background px-2 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Database className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate text-left">{value ?? 'Select database'}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
      </ComboboxTrigger>
      <ComboboxPopup>
        <div className="p-1">
          <ComboboxInput size="sm" showTrigger={false} placeholder="Search databases" aria-label="Search databases" />
        </div>
        <ComboboxEmpty>No matching databases</ComboboxEmpty>
        <ComboboxList>
          {(name: string) => (
            <ComboboxItem key={name} value={name} className="break-all">
              <span className="whitespace-pre-wrap">{name}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  )
}
