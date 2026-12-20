import { useRef, useState } from 'react'
import { Braces, FileJson, Table2, FileSpreadsheet, FileUp, RefreshCw, Sheet, TriangleAlert } from 'lucide-react'
import type { ColumnInfo } from '@/gen/query_pb'
import { delimiters, maxCsvBytes, rowCount, type CsvPreview, type CsvRow, type Mapping } from '@/lib/csv-import'
import { columnLetter, sheetPreview, type SheetSelection, type Worksheet } from '@/lib/excel-import'
import { jsonValue, type JsonData, type JsonMapping } from '@/lib/json-import'
import { JsonViewer } from './JsonViewer'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'

const selectClass = 'h-11 min-w-0 max-w-full border border-input bg-background px-2 text-base focus-visible:outline-primary sm:h-8 sm:text-[13px]'

function Value({ value, issue }: { value: string | null; issue?: boolean }) {
  if (issue) return <span className="text-amber-800">Cell error</span>
  if (value) return value.length > 256 ? value.slice(0, 256) + '…' : value
  return <em className="text-muted-foreground">{value === null ? 'NULL' : '""'}</em>
}

function SourceValue({ json, row, source, value, issue }: {
  json?: JsonData; row: number; source: number; value: string | null; issue?: boolean
}) {
  if (json && value === null) {
    return json.sample[row].has(json.keys[source]) ? <em className="text-muted-foreground">null</em>
      : <em className="text-amber-800">Missing</em>
  }
  return <Value value={value} issue={issue} />
}

function Preview({ names, rows, count, sheet, header, sources, json }: {
  json?: JsonData
  names: string[]
  rows: CsvRow[]
  count: number
  sheet?: Worksheet
  header?: boolean
  sources?: number[]
}) {
  const [raw, setRaw] = useState(false)
  const toggle = json && !sources
  const source = (j: number) => sources?.[j] ?? j
  const line = (i: number) => sheet ? sheet.rowNumbers[i + (header ? 1 : 0)] : json?.lines?.[i] ?? i + 1
  return (
    <>
      <div className={cn('mb-2 flex flex-wrap items-center gap-2', toggle && 'mt-4')}>
        <strong className={toggle ? 'max-sm:hidden' : undefined}>Preview{sheet && <span className="font-normal text-muted-foreground"> · {sheet.name}</span>}</strong>
        {toggle && (
          <div role="group" aria-label="Preview format" className="flex">
            {['Table', 'JSON'].map((label, i) => (
              <Button key={label} size="sm" variant="outline" aria-pressed={raw === !!i} onClick={() => setRaw(!!i)}
                className="text-xs aria-pressed:border-primary aria-pressed:bg-blue-50 aria-pressed:text-primary max-sm:h-11">
                {i ? <Braces /> : <Table2 />} {label}
              </Button>
            ))}
          </div>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{count > rows.length && 'First 5 of '}{rowCount(count)}</span>
      </div>
      {toggle && raw ? (
        <JsonViewer value={json.source} className="max-h-64 overflow-auto border bg-muted/30 p-3" />
      ) : (
        <div className="overflow-auto border" tabIndex={0}>
          <table className="w-full text-left text-xs whitespace-nowrap [&_th]:bg-muted/50 [&_th]:font-medium [&_th]:text-muted-foreground [&_tr+tr]:border-t [&_tr>*]:max-w-56 [&_tr>*]:truncate [&_tr>*]:px-2.5 [&_tr>*]:py-2 [&_tr>*+*]:border-l">
            <thead className="border-b"><tr><th>{json?.lines ? 'Line' : '#'}</th>{names.map((name, i) => <th key={i}>
              {sheet && <span className="mr-2 text-[11px] text-muted-foreground">{columnLetter(source(i))}</span>}{name}
            </th>)}</tr></thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  <td className="w-9 text-right text-muted-foreground">{line(i)}</td>
                  {row.map((value, j) => {
                    const issue = sheet?.sampleErrors.has(columnLetter(source(j)) + line(i))
                    const formula = sheet?.sampleFormulas.has(columnLetter(source(j)) + line(i))
                    return (
                      <td key={j}>
                        <SourceValue json={toggle ? json : undefined} row={i} source={j} value={value} issue={issue} />
                        {formula && !issue && <span className="ml-2 text-primary" title="Saved formula result">ƒx</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

type Issue = SheetSelection['issues'][number]

function CellWarning({ issue }: { issue: Issue }) {
  return (
    <div className="my-3 flex gap-2 bg-amber-50 p-3 text-xs text-amber-900" role="alert">
      <TriangleAlert className="size-4 shrink-0" />
      <div>
        <strong>{issue.address} · {issue.reason}</strong>
        <p>Correct the cell and save the workbook, or leave this column unmapped.</p>
      </div>
    </div>
  )
}

function SheetPicker({ selection, onSheet }: { selection: SheetSelection; onSheet: (i: number) => void }) {
  const { book, main, header } = selection
  if (book.sheets.length === 1) return <span className="flex items-center gap-2"><Sheet className="size-4" />{main.name}</span>
  return (
    <label className="flex min-w-0 items-center gap-2 max-sm:w-full max-sm:justify-between">
      Worksheet
      <select className={cn(selectClass, 'sm:max-w-60')} value={book.sheets.indexOf(main)} onChange={e => onSheet(Number(e.target.value))}>
        {book.sheets.map((s, i) => (
          <option key={i} value={i}>{s.name} · {rowCount(Math.max(0, s.rowNumbers.length - Number(header)))}</option>
        ))}
      </select>
    </label>
  )
}

export function FileStep({ file, onFile, preview, error, detected, delimiter, setDelimiter, header, setHeader,
  selection, combine, setCombine, onSheet, json }: {
  json?: JsonData
  selection?: SheetSelection
  combine: boolean
  setCombine: (checked: boolean) => void
  onSheet: (index: number) => void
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
  const { book, matching = [] } = selection ?? {}
  const Icon = json ? FileJson : FileSpreadsheet
  const [drag, setDrag] = useState(false)
  return (
    <>
      <input type="file" hidden ref={input} accept=".csv,.tsv,.xlsx,.json,.jsonl,.ndjson,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e => {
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
            <Icon className={cn('size-6 shrink-0 max-sm:hidden', book ? 'text-green-700' : 'text-primary')} />
            <div className="min-w-0">
              <strong className="break-all">{file}</strong>
              {json ? (
                <p className="text-xs text-muted-foreground">
                  {json.kind} · {rowCount(json.preview.count)} · {json.keys.length} {json.keys.length === 1 ? 'key' : 'keys'}
                </p>
              ) : book ? (
                <p className="text-xs text-muted-foreground">
                  Excel · {book.sheets.length} visible worksheet{book.sheets.length !== 1 && 's'}
                  {!!book.hidden && ` · ${book.hidden} hidden`}
                </p>
              ) : preview && <p className="text-xs text-muted-foreground">{rowCount(preview.count)} · {preview.names.length} columns · UTF-8</p>}
            </div>
            <Button className="ml-auto max-sm:h-11 max-sm:text-xs" variant="outline" size="sm" onClick={() => onFile()}>Change file</Button>
          </>
        ) : (
          <>
            <FileUp className="size-7 text-primary" />
            <strong>Drop a CSV, Excel or JSON file here</strong>
            <Button variant="outline" onClick={() => input.current?.click()}>Choose file…</Button>
            <span className="text-center text-xs text-muted-foreground">.csv, .xlsx, .json, .jsonl or .ndjson · Up to {maxCsvBytes / 1024 / 1024} MiB</span>
          </>
        )}
      </div>
      {file && !json && (
        <div className="my-4 flex flex-wrap items-center justify-between gap-2">
          {selection ? <SheetPicker selection={selection} onSheet={onSheet} /> : (
            <label className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
              Delimiter
              <select className={selectClass} value={delimiter} onChange={e => setDelimiter(e.target.value)}>
                {[...delimiters].map(([d, label]) => <option key={d} value={d}>{label}{d === detected && ' (detected)'}</option>)}
              </select>
            </label>
          )}
          <label className="flex cursor-pointer items-center gap-2 max-sm:min-h-11">
            <input className="size-4 accent-primary" type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} />
            First row is a header
          </label>
        </div>
      )}
      {!!matching.length && (
        <label className="mb-4 flex cursor-pointer items-center gap-2 max-sm:min-h-11">
          <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={combine} onChange={e => setCombine(e.target.checked)} />
          <span>
            Also import {matching.length === 1 ? matching[0].name : `${matching.length} matching worksheets`}
            <span className="ml-2 text-xs text-muted-foreground">(+{rowCount(matching.reduce((n, s) => n + s.rowNumbers.length - 1, 0))})</span>
            {matching.length > 1 && <span className="block text-xs text-muted-foreground">{matching.map(s => s.name).join(', ')}</span>}
          </span>
        </label>
      )}
      {error && <p className="mt-3 text-destructive" role="alert">{error}</p>}
      {preview && !error && (
        <>
          <Preview {...preview} json={json} sheet={selection?.main} header={header} />
          {selection?.issues.length ? <CellWarning issue={selection.issues[0]} /> : (
            <p className="mt-3 text-xs text-muted-foreground">
              {json ? 'Missing keys and null become SQL NULL. Empty strings stay empty. Each nested object or array maps to one column.'
                : selection ? 'Blank cells become NULL. Empty rows are skipped.' : 'Unquoted empty fields become NULL. Quoted empty fields ("") stay empty strings.'}
              {selection?.selected.some(s => s.hasFormulas) && ' Formulas use saved results and are never run.'}
            </p>
          )}
        </>
      )}
    </>
  )
}

interface MappingProps {
  json?: JsonData
  plan?: JsonMapping
  selection?: SheetSelection
  columns: ColumnInfo[]
  preview: CsvPreview
  mapping: Mapping
  skipped: string[]
}

function NullCounts({ plan }: { plan?: JsonMapping }) {
  if (!plan?.counts.length) return null
  return (
    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
      {plan.counts.map(({ column, missing, nulls }) => (
        <p key={column}>{column} · {[
          missing && missing.toLocaleString() + ' missing', nulls && nulls.toLocaleString() + ' null',
        ].filter(Boolean).join(', ')} → SQL NULL</p>
      ))}
    </div>
  )
}

function fallback(column: ColumnInfo) {
  if (column.automatic) return 'Auto-generated'
  if (column.defaultValue) return 'Default · ' + column.defaultValue
  return column.nullable ? 'Use NULL' : 'Choose column…'
}

export function MappingStep({ columns, preview, mapping, skipped, missing, onChange, selection, blocked, json, plan }: MappingProps & {
  blocked?: Issue
  missing: string[]
  onChange: (mapping?: Mapping) => void
}) {
  const used = new Set(mapping.values())
  const noun = json ? 'keys' : 'columns'
  const grid = 'grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] gap-x-3 gap-y-1 items-center px-2 sm:px-3 py-2'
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
        <p className="text-muted-foreground">* Required · {skipped.length ? 'Unused ' + noun + ' — ' + skipped.join(', ') : 'All source ' + noun + ' are mapped.'}</p>
      </div>
      {blocked && <CellWarning issue={blocked} />}
      {plan?.issue && (
        <div className="my-3 flex gap-2 bg-amber-50 p-3 text-xs text-amber-900" role="alert">
          <TriangleAlert className="size-4 shrink-0" />
          <div><strong>{plan.issue.message}</strong><p>{plan.issue.help}</p></div>
        </div>
      )}
      <div className="divide-y border">
        <div className={cn(grid, 'bg-muted/50 text-xs text-muted-foreground')}>
          <span>Table column</span><span>{json ? 'JSON key' : selection ? 'Worksheet column' : 'CSV column'}</span><span className="max-sm:hidden">First value</span>
        </div>
        {columns.map(column => {
          const { name, automatic, nullable, defaultValue } = column
          const source = mapping.get(name)
          const firstError = selection && source !== undefined && selection.main.sampleErrors.has(
            columnLetter(source) + selection.main.rowNumbers[Number(selection.header)],
          )
          const required = !automatic && !nullable && !defaultValue
          const needed = (required && source === undefined) || (blocked && blocked.column === source) || (plan?.issue && plan.issue.source === source)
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
                  {preview.names.map((label, i) => <option key={i} value={i} disabled={used.has(i) && source !== i}>{selection?.header && columnLetter(i) + ' · '}{label}</option>)}
                </select>
              )}
              <div className={cn('truncate text-xs max-sm:col-start-2', source === undefined && 'max-sm:hidden')}>
                {source === undefined ? '—' : <><span className="sm:hidden">Sample · </span><SourceValue json={json} row={0} source={source} value={preview.rows[0][source]} issue={firstError} /></>}
              </div>
            </div>
          )
        })}
      </div>
      <NullCounts plan={plan} />
    </>
  )
}

export function ReviewStep({ file, columns, preview, mapping, skipped, selection, json, plan }: MappingProps & { file: string }) {
  const [index, setIndex] = useState(0)
  const sheet = selection?.selected[index] ?? selection?.main
  const shown = selection && sheet ? sheetPreview(sheet, selection.header) : preview
  const mapped = columns.filter(c => mapping.has(c.name)).map(c => c.name)
  const sources = mapped.map(name => mapping.get(name)!)
  const rows = json && plan
    ? json.sample.map(record => plan.fields.map(f => jsonValue(record.get(f.key), f.json)))
    : shown.rows.map(row => sources.map(j => row[j]))
  const omitted = columns.filter(c => !mapping.has(c.name))
  return (
    <>
      <strong>Insert {rowCount(selection?.count ?? preview.count)} from {file}</strong>
      <p className="mt-1 mb-4 text-xs text-muted-foreground">Insert only. If any row fails, the entire import rolls back.</p>
      {selection && selection.selected.length > 1 && (
        <div className="mb-4 flex overflow-x-auto">
          {selection.selected.map((s, i) => (
            <Button key={s.name} variant="outline" aria-pressed={s === sheet} onClick={() => setIndex(i)}
              className={cn('text-xs max-sm:h-11', s === sheet && 'border-primary bg-blue-50 text-primary')}>
              <Sheet /> {s.name} · {rowCount(s.rowNumbers.length - 1)}
            </Button>
          ))}
        </div>
      )}
      <Preview names={mapped} json={json} rows={rows} count={shown.count}
        sources={sources} sheet={sheet} header={selection?.header} />
      <NullCounts plan={plan} />
      {!!omitted.length && (
        <dl className="mt-4 grid grid-cols-[1fr_2fr] gap-2 bg-muted/50 p-3 text-xs">
          {omitted.map(c => (
            <div className="contents" key={c.name}>
              <dt className="text-muted-foreground">{c.name}</dt><dd>{fallback(c)}</dd>
            </div>
          ))}
        </dl>
      )}
      {selection?.selected.some(s => s.hasFormulas) && (
        <p className="mt-3 text-xs text-muted-foreground">Saved formula results may be out of date. Recalculate and save in Excel to refresh them.</p>
      )}
      {!!skipped.length && <p className="mt-3 text-xs text-amber-800">Skipped {json ? 'keys' : 'columns'} — {skipped.join(', ')}</p>}
    </>
  )
}
