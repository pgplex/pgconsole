import { useRef, useState } from 'react'
import { FileSpreadsheet, FileUp, RefreshCw } from 'lucide-react'
import type { ColumnInfo } from '@/gen/query_pb'
import { delimiters, maxCsvBytes, rowCount, type CsvPreview, type CsvRow, type Mapping } from '@/lib/csv-import'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'

const selectClass = 'h-11 min-w-0 max-w-full border border-input bg-background px-2 text-base focus-visible:outline-primary sm:h-8 sm:text-[13px]'

function Value({ value }: { value: string | null }) {
  if (value) return value.length > 256 ? value.slice(0, 256) + '…' : value
  return <em className="text-muted-foreground">{value === null ? 'NULL' : '""'}</em>
}

function Preview({ names, rows, count }: { names: string[]; rows: CsvRow[]; count: number }) {
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <strong>Preview</strong>
        <span className="text-xs text-muted-foreground">{count > rows.length && 'First 5 of '}{rowCount(count)}</span>
      </div>
      <div className="overflow-auto border" tabIndex={0}>
        <table className="w-full text-left text-xs whitespace-nowrap [&_th]:bg-muted/50 [&_th]:font-medium [&_th]:text-muted-foreground [&_tr+tr]:border-t [&_tr>*]:max-w-56 [&_tr>*]:truncate [&_tr>*]:px-2.5 [&_tr>*]:py-2 [&_tr>*+*]:border-l">
          <thead className="border-b"><tr><th>#</th>{names.map((name, i) => <th key={i}>{name}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td className="w-9 text-right text-muted-foreground">{i + 1}</td>
                {row.map((value, j) => <td key={j}><Value value={value} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function CsvFileStep({ file, onFile, preview, error, detected, delimiter, setDelimiter, header, setHeader }: {
  file?: string
  onFile: (file?: File) => void
  preview?: CsvPreview
  error?: string
  detected: string
  delimiter: string
  setDelimiter: (d: string) => void
  header: boolean
  setHeader: (checked: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  return (
    <>
      <input type="file" hidden ref={input} accept=".csv,.tsv,text/csv" onChange={e => {
        const file = e.target.files?.[0]
        if (file) onFile(file)
        e.target.value = ''
      }} />
      <div
        className={cn('flex items-center gap-3 border bg-muted/30 p-3', !file && 'flex-col border-dashed py-10', drag && 'border-primary bg-accent')}
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => {
          e.preventDefault()
          setDrag(false)
          if (e.dataTransfer.files.length) onFile(e.dataTransfer.files[0])
        }}
      >
        {file ? (
          <>
            <FileSpreadsheet className="size-6 shrink-0 text-primary max-sm:hidden" />
            <div className="min-w-0">
              <strong className="break-all">{file}</strong>
              {preview && <p className="text-xs text-muted-foreground">{rowCount(preview.count)} · {preview.names.length} columns · UTF-8</p>}
            </div>
            <Button className="ml-auto max-sm:h-11 max-sm:text-xs" variant="outline" size="sm" onClick={() => onFile()}>Change file</Button>
          </>
        ) : (
          <>
            <FileUp className="size-7 text-primary" />
            <strong>Drop a CSV file here</strong>
            <Button variant="outline" onClick={() => input.current?.click()}>Choose file…</Button>
            <span className="text-xs text-muted-foreground">UTF-8 · Up to {maxCsvBytes / 1024 / 1024} MiB</span>
          </>
        )}
      </div>
      {file && (
        <div className="my-4 flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
            Delimiter
            <select className={selectClass} value={delimiter} onChange={e => setDelimiter(e.target.value)}>
              {[...delimiters].map(([d, label]) => <option key={d} value={d}>{label}{d === detected && ' (detected)'}</option>)}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 max-sm:min-h-11">
            <input className="size-4 accent-primary" type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} />
            First row is a header
          </label>
        </div>
      )}
      {error && <p className="mt-3 text-destructive" role="alert">{error}</p>}
      {preview && (
        <>
          <Preview {...preview} />
          <p className="mt-3 text-xs text-muted-foreground">Unquoted empty fields become NULL. Quoted empty fields ("") stay empty strings.</p>
        </>
      )}
    </>
  )
}

interface MappingProps {
  columns: ColumnInfo[]
  preview: CsvPreview
  mapping: Mapping
  skipped: string[]
}

function fallback(column: ColumnInfo) {
  if (column.automatic) return 'Auto-generated'
  if (column.defaultValue) return 'Default · ' + column.defaultValue
  return column.nullable ? 'Use NULL' : 'Choose column…'
}

export function CsvMappingStep({ columns, preview, mapping, skipped, missing, onChange }: MappingProps & {
  missing: string[]
  onChange: (mapping?: Mapping) => void
}) {
  const used = new Set(mapping.values())
  const grid = 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:grid-cols-[1fr_1.25fr_1fr] gap-x-3 gap-y-1 items-center px-2 sm:px-3 py-2'
  return (
    <>
      <div className="flex items-center justify-between">
        <strong>{mapping.size} columns mapped</strong>
        <Button size="sm" variant="link" className="px-0 text-xs text-primary max-sm:h-11" onClick={() => onChange()}>
          <RefreshCw /> Reset matches
        </Button>
      </div>
      <div role="status" className="mt-1 mb-3 space-y-1 text-xs">
        {missing.length > 0 && <p className="text-amber-800">Map {missing.join(', ')} to continue.</p>}
        <p className="text-muted-foreground">* Required · {skipped.length ? 'Unused CSV columns — ' + skipped.join(', ') : 'All CSV columns are mapped.'}</p>
      </div>
      <div className="divide-y border">
        <div className={cn(grid, 'bg-muted/50 text-xs text-muted-foreground')}>
          <span>Table column</span><span>CSV column</span><span className="max-sm:hidden">First value</span>
        </div>
        {columns.map(column => {
          const { name, automatic, nullable, defaultValue } = column
          const source = mapping.get(name)
          const required = !automatic && !nullable && !defaultValue
          const needed = required && source === undefined
          return (
            <div className={cn(grid, needed && 'bg-amber-50')} key={name}>
              <div>
                <strong>{name}</strong>{required && <span className="text-amber-800"> *</span>}
                <div className="text-xs text-muted-foreground">{column.displayType || column.type}</div>
              </div>
              {automatic ? <span className="text-xs text-muted-foreground">{fallback(column)}</span> : (
                <select title={source === undefined ? fallback(column) : preview.names[source]} aria-label={name} required={required} className={cn(selectClass, needed && 'border-amber-500 text-amber-900')}
                  value={source ?? ''} onChange={e => {
                    const next = new Map(mapping)
                    if (e.target.value === '') next.delete(name)
                    else next.set(name, Number(e.target.value))
                    onChange(next)
                  }}>
                  <option value="">{fallback(column)}</option>
                  {preview.names.map((label, i) => <option key={i} value={i} disabled={used.has(i) && source !== i}>{label}</option>)}
                </select>
              )}
              <div className={cn('truncate text-xs max-sm:col-start-2', source === undefined && 'max-sm:hidden')}>
                {source === undefined ? '—' : <><span className="sm:hidden">Sample · </span><Value value={preview.rows[0][source]} /></>}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

export function CsvReviewStep({ file, columns, preview, mapping, skipped }: MappingProps & { file: string }) {
  const mapped = columns.filter(c => mapping.has(c.name)).map(c => c.name)
  const omitted = columns.filter(c => !mapping.has(c.name))
  return (
    <>
      <strong>Insert {rowCount(preview.count)} from {file}</strong>
      <p className="mt-1 mb-4 text-xs text-muted-foreground">Insert only. If any row fails, the entire import rolls back.</p>
      <Preview names={mapped} rows={preview.rows.map(row => mapped.map(name => row[mapping.get(name)!]))} count={preview.count} />
      {!!omitted.length && (
        <dl className="mt-4 grid grid-cols-[1fr_2fr] gap-2 bg-muted/50 p-3 text-xs">
          {omitted.map(c => (
            <div className="contents" key={c.name}>
              <dt className="text-muted-foreground">{c.name}</dt><dd>{fallback(c)}</dd>
            </div>
          ))}
        </dl>
      )}
      {!!skipped.length && <p className="mt-3 text-xs text-amber-800">Skipped CSV columns — {skipped.join(', ')}</p>}
    </>
  )
}
