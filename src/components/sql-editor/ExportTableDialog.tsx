import { useRef, useState } from 'react'
import { Download, File, FileCode, FileSpreadsheet, Table2 } from 'lucide-react'
import { useConnections, useTableInfo } from '@/hooks/useQuery'
import { tableFilename, tableFormats, type TableFormat, type TableTarget } from '@/lib/table-export'
import { Button } from '../ui/button'
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from '../ui/dialog'
import { formatRowCount } from './schema/shared'
import { downloadTable } from './table-export'

interface Props {
  target: TableTarget
  trigger: HTMLElement
  onClose: () => void
}

export function ExportTableDialog({ target, trigger, onClose }: Props) {
  const [format, setFormat] = useState<TableFormat>('csv')
  const submitted = useRef(false)
  const { data: info } = useTableInfo(target, target.schema, target.table)
  const { data: connections } = useConnections()
  const connection = connections?.find(c => c.id === target.connectionId)
  const count = info?.rowCount
  const FileIcon = format === 'sql' ? FileCode : format === 'xlsx' ? FileSpreadsheet : File

  return (
    <Dialog defaultOpen onOpenChangeComplete={open => { if (!open) onClose() }}>
      <DialogPopup portalClassName="relative z-[101]" className="sm:max-w-[440px]" finalFocus={() => trigger}>
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Export table</DialogTitle>
          <DialogDescription className="text-[13px]">
            All rows. Query filters and limits don’t apply.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border bg-gray-50 px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <Table2 className="size-4.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 break-all">
                <div className="text-sm font-semibold">{target.schema}.{target.table}</div>
                <div className="text-xs text-muted-foreground">{connection?.name || target.connectionId} / {target.database}</div>
              </div>
            </div>
            {count !== undefined && count >= 0n && info?.kind && (
              <span className="ml-auto text-xs text-muted-foreground">{formatRowCount(count)} rows (est.)</span>
            )}
          </div>
          <fieldset className="my-4 min-w-0">
            <legend className="mb-1.5 text-[13px] font-semibold">Format</legend>
            <div className="grid grid-cols-6 sm:flex">
              {(Object.keys(tableFormats) as TableFormat[]).map(f => (
                <label key={f} className="relative col-span-2 -mr-px flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap border py-2 text-[13px] max-sm:min-h-11 max-sm:[&:nth-child(n+4)]:col-span-3 max-sm:[&:nth-child(n+4)]:-mt-px sm:last:min-w-24 sm:last:flex-[1.65] hover:bg-accent has-checked:z-10 has-checked:border-primary has-checked:bg-blue-50 has-checked:text-blue-700 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-primary sm:py-1.5">
                  <input type="radio" className="sr-only" name="format" value={f} checked={f === format} onChange={() => setFormat(f)} />
                  {tableFormats[f].label}
                </label>
              ))}
            </div>
            <div className="mt-2 text-xs text-muted-foreground max-sm:min-h-8" aria-live="polite">{tableFormats[format].description}</div>
          </fieldset>
          <div className="flex items-center gap-2 break-all text-[13px] text-gray-600">
            <FileIcon className="size-3.5 shrink-0" />
            {tableFilename(target, format)}
          </div>
        </DialogPanel>
        <DialogFooter className="flex-row justify-end max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-sm">
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <DialogClose
            render={<Button />}
            onClick={() => {
              if (submitted.current) return
              submitted.current = true
              downloadTable(target, format)
            }}
          >
            <Download /> Export {format === 'sql' ? 'SQL' : tableFormats[format].label}
          </DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  )
}
