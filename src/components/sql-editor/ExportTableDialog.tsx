import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './ExportTableDialog.module.css'
import { cn } from '@/lib/utils'
import { useRef, useState } from 'react'
import { Download, File, FileCode, FileSpreadsheet, Table2 } from 'lucide-react'
import { useConnections, useTableInfo } from '@/hooks/useQuery'
import { tableFilename, tableFormats, type TableFormat, type TableTarget } from '@/lib/table-export'
import { Button } from '../ui/button'
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from '../ui/dialog'
import { formatRowCount } from './schema/shared'
import { downloadTable } from './table-export'

const styles = stylex.create({
  portal: { position: 'relative', zIndex: 101 },
  popup: { maxWidth: { default: '32rem', '@media (width >= 40rem)': '440px' } },
  title: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  dialogDescription: { lineHeight: 1.5, fontSize: '13px' },
  tableSummary: {
    borderRadius: 'var(--radius-panel)',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: '0.75rem',
    rowGap: '0.25rem',
    borderWidth: '1px',
    backgroundColor: 'var(--color-gray-50)',
    paddingInline: '0.75rem',
    paddingBlock: '0.625rem',
  },
  tableName: { display: 'flex', minWidth: '0', alignItems: 'center', gap: '0.5rem' },
  table2: { width: '1.125rem', height: '1.125rem', flexShrink: 0, color: 'var(--muted-foreground)' },
  tableDetails: { minWidth: '0', wordBreak: 'break-all' },
  schemaBlock: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', fontWeight: 600 },
  connection: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
  rowCount: {
    marginLeft: 'auto',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  fieldset: { marginBlock: '1rem', minWidth: '0' },
  formatLegend: { marginBottom: '0.375rem', fontSize: '13px', fontWeight: 600 },
  formats: {
    gap: '0.25rem',
    display: { default: 'grid', '@media (width >= 40rem)': 'flex' },
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  },
  label: {
    position: 'relative',
    gridColumn: 'span 2 / span 2',
    borderRadius: 'var(--radius)',
    display: 'flex',
    flex: { default: '1 1 0%', '@media (width >= 40rem)': { default: null, ':last-child': '1.65' } },
    cursor: 'pointer',
    alignItems: 'center',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
    borderWidth: '1px',
    paddingBlock: { default: '0.5rem', '@media (width >= 40rem)': '0.375rem' },
    fontSize: '13px',
    minHeight: { default: null, '@media (width < 40rem)': '2.75rem' },
    minWidth: { default: null, '@media (width >= 40rem)': { default: null, ':last-child': '6rem' } },
    backgroundColor: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
  },
  descriptionBlock: {
    marginTop: '0.5rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
    minHeight: { default: null, '@media (width < 40rem)': '2rem' },
  },
  filename: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    wordBreak: 'break-all',
    fontSize: '13px',
    color: 'var(--color-gray-600)',
  },
  icon14Fixed: { width: '0.875rem', height: '0.875rem', flexShrink: 0 },
  dialogFooter: { flexDirection: 'row', justifyContent: 'flex-end' },
})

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
      <DialogPopup portalClassName={stylex.props(styles.portal).className} xstyle={styles.popup} finalFocus={() => trigger}>
        <DialogHeader>
          <DialogTitle xstyle={styles.title}>Export table</DialogTitle>
          <DialogDescription xstyle={styles.dialogDescription}>
            All rows. Query filters and limits don’t apply.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div {...stylex.props(styles.tableSummary)}>
            <div {...stylex.props(styles.tableName)}>
              <Table2 {...stylex.props(styles.table2)} />
              <div {...stylex.props(styles.tableDetails)}>
                <div {...stylex.props(styles.schemaBlock)}>{target.schema}.{target.table}</div>
                <div {...stylex.props(styles.connection)}>{connection?.name || target.connectionId} / {target.database}</div>
              </div>
            </div>
            {count !== undefined && count >= 0n && info?.kind && (
              <span {...stylex.props(styles.rowCount)}>{formatRowCount(count)} rows (est.)</span>
            )}
          </div>
          <fieldset {...stylex.props(styles.fieldset)}>
            <legend {...stylex.props(styles.formatLegend)}>Format</legend>
            <div {...stylex.props(styles.formats)}>
              {(Object.keys(tableFormats) as TableFormat[]).map(f => (
                <label key={f} className={cn(styles.label, selectors.label)}>
                  <input type="radio" {...stylex.props(shared.visuallyHidden)} name="format" value={f} checked={f === format} onChange={() => setFormat(f)} />
                  {tableFormats[f].label}
                </label>
              ))}
            </div>
            <div {...stylex.props(styles.descriptionBlock)} aria-live="polite">{tableFormats[format].description}</div>
          </fieldset>
          <div {...stylex.props(styles.filename)}>
            <FileIcon {...stylex.props(styles.icon14Fixed)} />
            {tableFilename(target, format)}
          </div>
        </DialogPanel>
        <DialogFooter xstyle={[styles.dialogFooter, selectors.dialogFooter]}>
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
