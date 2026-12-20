import * as stylex from '@stylexjs/stylex'
import selectors from './ImportSteps.module.css'
import { cn } from '@/lib/utils'
import { useRef, useState } from 'react'
import { Braces, FileJson, Table2, FileSpreadsheet, FileUp, RefreshCw, Sheet, TriangleAlert } from 'lucide-react'
import type { ColumnInfo } from '@/gen/query_pb'
import { delimiters, maxCsvBytes, rowCount, type CsvPreview, type CsvRow, type Mapping } from '@/lib/csv-import'
import { columnLetter, sheetPreview, type SheetSelection, type Worksheet } from '@/lib/excel-import'
import { jsonValue, type JsonData, type JsonMapping } from '@/lib/json-import'
import { JsonViewer } from './JsonViewer'
import { Button } from '../ui/button'

const styles = stylex.create({
  selectControl: {
    borderRadius: 'var(--radius)',
    height: { default: '2.75rem', '@media (width >= 40rem)': '2rem' },
    minWidth: '0',
    maxWidth: '100%',
    borderWidth: '1px',
    borderColor: 'var(--input)',
    backgroundColor: 'var(--background)',
    paddingInline: '0.5rem',
    fontSize: { default: '1rem', '@media (width >= 40rem)': '13px' },
    lineHeight: 1.5,
    outlineColor: { default: null, ':focus-visible': 'var(--primary)' },
  },
  cellErrorText: { color: 'var(--color-amber-800)' },
  muted: { color: 'var(--muted-foreground)' },
  previewHeader: { marginBottom: '0.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' },
  previewToggle: { marginTop: '1rem' },
  hideOnMobile: { display: { default: null, '@media (width < 40rem)': 'none' } },
  sheetName: { fontWeight: 400, color: 'var(--muted-foreground)' },
  formatToggle: { display: 'flex' },
  formatButton: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    height: { default: '1.75rem', '@media (width < 40rem)': '2.75rem' },
  },
  rowCount: {
    marginLeft: 'auto',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  jsonViewer: {
    borderRadius: 'var(--radius-panel)',
    maxHeight: '16rem',
    overflow: 'auto',
    borderWidth: '1px',
    backgroundColor: 'color-mix(in oklab, var(--muted) 30%, transparent)',
    padding: '0.75rem',
  },
  scrollRegion: { borderRadius: 'var(--radius-panel)', overflow: 'auto', borderWidth: '1px' },
  table: {
    width: '100%',
    textAlign: 'left',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    whiteSpace: 'nowrap',
  },
  thead: { borderBottomWidth: '1px' },
  columnLetter: { marginRight: '0.5rem', fontSize: '11px', color: 'var(--muted-foreground)' },
  td: { width: '2.25rem', textAlign: 'right', color: 'var(--muted-foreground)' },
  savedFormulaResultText: { marginLeft: '0.5rem', color: 'var(--muted-foreground)' },
  alertBlock: {
    borderRadius: 'var(--radius-panel)',
    marginBlock: '0.75rem',
    display: 'flex',
    gap: '0.5rem',
    backgroundColor: 'var(--color-amber-50)',
    padding: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-amber-900)',
  },
  icon16Fixed: { width: '1rem', height: '1rem', flexShrink: 0 },
  singleSheet: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  icon16: { width: '1rem', height: '1rem' },
  worksheetLabel: {
    display: 'flex',
    minWidth: '0',
    alignItems: 'center',
    gap: '0.5rem',
    width: { default: null, '@media (width < 40rem)': '100%' },
    justifyContent: { default: null, '@media (width < 40rem)': 'space-between' },
  },
  worksheetSelect: { maxWidth: { default: '100%', '@media (width >= 40rem)': '15rem' } },
  dropZone: {
    borderRadius: 'var(--radius)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    borderWidth: '1px',
    backgroundColor: 'color-mix(in oklab, var(--muted) 30%, transparent)',
    padding: '0.75rem',
  },
  emptyDropZone: { flexDirection: 'column', borderStyle: 'dashed', paddingBlock: '2.5rem' },
  dragging: { borderColor: 'var(--primary)', backgroundColor: 'var(--accent)' },
  icon: {
    width: '1.5rem',
    height: '1.5rem',
    flexShrink: 0,
    display: { default: null, '@media (width < 40rem)': 'none' },
  },
  workbookIcon: { color: 'var(--color-green-700)' },
  fileIcon: { color: 'var(--muted-foreground)' },
  fileDetails: { minWidth: '0' },
  fileStrong: { wordBreak: 'break-all' },
  kindP: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
  changeFileButton: {
    marginLeft: 'auto',
    height: { default: '1.75rem', '@media (width < 40rem)': '2.75rem' },
    fontSize: { default: '0.875rem', '@media (width < 40rem)': '0.75rem' },
    lineHeight: { default: 'var(--line-height-sm)', '@media (width < 40rem)': 'var(--line-height-xs)' },
  },
  fileUp: { width: '1.75rem', height: '1.75rem', color: 'var(--muted-foreground)' },
  fileTypes: {
    textAlign: 'center',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  fileOptions: {
    marginBlock: '1rem',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
  },
  delimiterLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    width: { default: null, '@media (width < 40rem)': '100%' },
    justifyContent: { default: null, '@media (width < 40rem)': 'space-between' },
  },
  label: {
    display: 'flex',
    cursor: 'pointer',
    alignItems: 'center',
    gap: '0.5rem',
    minHeight: { default: null, '@media (width < 40rem)': '2.75rem' },
  },
  input: { width: '1rem', height: '1rem', accentColor: 'var(--primary)' },
  label2: {
    marginBottom: '1rem',
    display: 'flex',
    cursor: 'pointer',
    alignItems: 'center',
    gap: '0.5rem',
    minHeight: { default: null, '@media (width < 40rem)': '2.75rem' },
  },
  input2: { width: '1rem', height: '1rem', flexShrink: 0, accentColor: 'var(--primary)' },
  matchingRows: {
    marginLeft: '0.5rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  matchingSheets: { display: 'block', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
  alertP: { marginTop: '0.75rem', color: 'var(--destructive)' },
  formulaWarning: {
    marginTop: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  summary: {
    marginTop: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  mappingRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0,2fr) minmax(0,3fr)',
      '@media (width >= 40rem)': 'minmax(0,1fr) minmax(0,1.25fr) minmax(0,1fr)',
    },
    columnGap: '0.75rem',
    rowGap: '0.25rem',
    alignItems: 'center',
    paddingInline: { default: '0.5rem', '@media (width >= 40rem)': '0.75rem' },
    paddingBlock: '0.5rem',
  },
  mappingHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  changeMapping: {
    paddingInline: '0',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--primary)',
    height: { default: '1.75rem', '@media (width < 40rem)': '2.75rem' },
  },
  statusBlock: { marginTop: '0.25rem', marginBottom: '0.75rem', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  mappingTable: { borderWidth: '1px' },
  mappingHeading: {
    backgroundColor: 'color-mix(in oklab, var(--muted) 50%, transparent)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  missingMapping: { backgroundColor: 'var(--color-amber-50)' },
  missingSelect: { borderColor: 'var(--color-amber-500)', color: 'var(--color-amber-900)' },
  label3: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    gridColumnStart: { default: null, '@media (width < 40rem)': 2 },
  },
  mobileLabel: { display: { default: null, '@media (width >= 40rem)': 'none' } },
  transactionHint: {
    marginTop: '0.25rem',
    marginBottom: '1rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--muted-foreground)',
  },
  sheetTabs: { marginBottom: '1rem', display: 'flex', overflowX: 'auto' },
  sheetTab: {
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    height: { default: '2rem', '@media (width < 40rem)': '2.75rem' },
  },
  activeSheet: {
    borderColor: 'var(--primary)',
    backgroundColor: 'var(--color-blue-50)',
    color: 'var(--primary)',
  },
  dl: {
    marginTop: '1rem',
    display: 'grid',
    gridTemplateColumns: '1fr 2fr',
    gap: '0.5rem',
    backgroundColor: 'color-mix(in oklab, var(--muted) 50%, transparent)',
    padding: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
  },
  columnDetails: { display: 'contents' },
  skippedP: {
    marginTop: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-amber-800)',
  },
})


function Value({ value, issue }: { value: string | null; issue?: boolean }) {
  if (issue) return <span {...stylex.props(styles.cellErrorText)}>Cell error</span>
  if (value) return value.length > 256 ? value.slice(0, 256) + '…' : value
  return <em {...stylex.props(styles.muted)}>{value === null ? 'NULL' : '""'}</em>
}

function SourceValue({ json, row, source, value, issue }: {
  json?: JsonData; row: number; source: number; value: string | null; issue?: boolean
}) {
  if (json && value === null) {
    return json.sample[row].has(json.keys[source]) ? <em {...stylex.props(styles.muted)}>null</em>
      : <em {...stylex.props(styles.cellErrorText)}>Missing</em>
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
      <div className={cn(styles.previewHeader, toggle && styles.previewToggle)}>
        <strong className={cn(toggle ? styles.hideOnMobile : undefined)}>Preview{sheet && <span {...stylex.props(styles.sheetName)}> · {sheet.name}</span>}</strong>
        {toggle && (
          <div role="group" aria-label="Preview format" {...stylex.props(styles.formatToggle)}>
            {['Table', 'JSON'].map((label, i) => (
              <Button key={label} size="sm" variant="outline" aria-pressed={raw === !!i} onClick={() => setRaw(!!i)}
                xstyle={[styles.formatButton, selectors.formatButton]}>
                {i ? <Braces /> : <Table2 />} {label}
              </Button>
            ))}
          </div>
        )}
        <span {...stylex.props(styles.rowCount)}>{count > rows.length && 'First 5 of '}{rowCount(count)}</span>
      </div>
      {toggle && raw ? (
        <JsonViewer value={json.source} {...stylex.props(styles.jsonViewer)} />
      ) : (
        <div {...stylex.props(styles.scrollRegion)} tabIndex={0}>
          <table className={cn(styles.table, selectors.table)}>
            <thead {...stylex.props(styles.thead)}><tr><th>{json?.lines ? 'Line' : '#'}</th>{names.map((name, i) => <th key={i}>
              {sheet && <span {...stylex.props(styles.columnLetter)}>{columnLetter(source(i))}</span>}{name}
            </th>)}</tr></thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  <td {...stylex.props(styles.td)}>{line(i)}</td>
                  {row.map((value, j) => {
                    const issue = sheet?.sampleErrors.has(columnLetter(source(j)) + line(i))
                    const formula = sheet?.sampleFormulas.has(columnLetter(source(j)) + line(i))
                    return (
                      <td key={j}>
                        <SourceValue json={toggle ? json : undefined} row={i} source={j} value={value} issue={issue} />
                        {formula && !issue && <span {...stylex.props(styles.savedFormulaResultText)} title="Saved formula result">ƒx</span>}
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
    <div {...stylex.props(styles.alertBlock)} role="alert">
      <TriangleAlert {...stylex.props(styles.icon16Fixed)} />
      <div>
        <strong>{issue.address} · {issue.reason}</strong>
        <p>Correct the cell and save the workbook, or leave this column unmapped.</p>
      </div>
    </div>
  )
}

function SheetPicker({ selection, onSheet }: { selection: SheetSelection; onSheet: (i: number) => void }) {
  const { book, main, header } = selection
  if (book.sheets.length === 1) return <span {...stylex.props(styles.singleSheet)}><Sheet {...stylex.props(styles.icon16)} />{main.name}</span>
  return (
    <label {...stylex.props(styles.worksheetLabel)}>
      Worksheet
      <select className={cn(styles.selectControl, styles.worksheetSelect)} value={book.sheets.indexOf(main)} onChange={e => onSheet(Number(e.target.value))}>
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
        className={cn(styles.dropZone, !file && styles.emptyDropZone, drag && styles.dragging)}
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
            <Icon className={cn(styles.icon, book ? styles.workbookIcon : styles.fileIcon)} />
            <div {...stylex.props(styles.fileDetails)}>
              <strong {...stylex.props(styles.fileStrong)}>{file}</strong>
              {json ? (
                <p {...stylex.props(styles.kindP)}>
                  {json.kind} · {rowCount(json.preview.count)} · {json.keys.length} {json.keys.length === 1 ? 'key' : 'keys'}
                </p>
              ) : book ? (
                <p {...stylex.props(styles.kindP)}>
                  Excel · {book.sheets.length} visible worksheet{book.sheets.length !== 1 && 's'}
                  {!!book.hidden && ` · ${book.hidden} hidden`}
                </p>
              ) : preview && <p {...stylex.props(styles.kindP)}>{rowCount(preview.count)} · {preview.names.length} columns · UTF-8</p>}
            </div>
            <Button xstyle={styles.changeFileButton} variant="outline" size="sm" onClick={() => onFile()}>Change file</Button>
          </>
        ) : (
          <>
            <FileUp {...stylex.props(styles.fileUp)} />
            <strong>Drop a CSV, Excel or JSON file here</strong>
            <Button variant="outline" onClick={() => input.current?.click()}>Choose file…</Button>
            <span {...stylex.props(styles.fileTypes)}>.csv, .xlsx, .json, .jsonl or .ndjson · Up to {maxCsvBytes / 1024 / 1024} MiB</span>
          </>
        )}
      </div>
      {file && !json && (
        <div {...stylex.props(styles.fileOptions)}>
          {selection ? <SheetPicker selection={selection} onSheet={onSheet} /> : (
            <label {...stylex.props(styles.delimiterLabel)}>
              Delimiter
              <select {...stylex.props(styles.selectControl)} value={delimiter} onChange={e => setDelimiter(e.target.value)}>
                {[...delimiters].map(([d, label]) => <option key={d} value={d}>{label}{d === detected && ' (detected)'}</option>)}
              </select>
            </label>
          )}
          <label {...stylex.props(styles.label)}>
            <input {...stylex.props(styles.input)} type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} />
            First row is a header
          </label>
        </div>
      )}
      {!!matching.length && (
        <label {...stylex.props(styles.label2)}>
          <input type="checkbox" {...stylex.props(styles.input2)} checked={combine} onChange={e => setCombine(e.target.checked)} />
          <span>
            Also import {matching.length === 1 ? matching[0].name : `${matching.length} matching worksheets`}
            <span {...stylex.props(styles.matchingRows)}>(+{rowCount(matching.reduce((n, s) => n + s.rowNumbers.length - 1, 0))})</span>
            {matching.length > 1 && <span {...stylex.props(styles.matchingSheets)}>{matching.map(s => s.name).join(', ')}</span>}
          </span>
        </label>
      )}
      {error && <p {...stylex.props(styles.alertP)} role="alert">{error}</p>}
      {preview && !error && (
        <>
          <Preview {...preview} json={json} sheet={selection?.main} header={header} />
          {selection?.issues.length ? <CellWarning issue={selection.issues[0]} /> : (
            <p {...stylex.props(styles.formulaWarning)}>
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
    <div className={cn(styles.summary, selectors.summary)}>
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
  return (
    <>
      <div {...stylex.props(styles.mappingHeader)}>
        <strong>{mapping.size} columns mapped</strong>
        <Button size="sm" variant="link" xstyle={styles.changeMapping} onClick={() => onChange()}>
          <RefreshCw /> Reset matches
        </Button>
      </div>
      <div role="status" className={cn(styles.statusBlock, selectors.statusBlock)}>
        {missing.length > 0 && <p {...stylex.props(styles.cellErrorText)}>Map {missing.join(', ')} to continue.</p>}
        <p {...stylex.props(styles.muted)}>* Required · {skipped.length ? 'Unused ' + noun + ' — ' + skipped.join(', ') : 'All source ' + noun + ' are mapped.'}</p>
      </div>
      {blocked && <CellWarning issue={blocked} />}
      {plan?.issue && (
        <div {...stylex.props(styles.alertBlock)} role="alert">
          <TriangleAlert {...stylex.props(styles.icon16Fixed)} />
          <div><strong>{plan.issue.message}</strong><p>{plan.issue.help}</p></div>
        </div>
      )}
      <div className={cn(styles.mappingTable, selectors.mappingTable)}>
        <div className={cn(styles.mappingRow, styles.mappingHeading)}>
          <span>Table column</span><span>{json ? 'JSON key' : selection ? 'Worksheet column' : 'CSV column'}</span><span {...stylex.props(styles.hideOnMobile)}>First value</span>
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
            <div className={cn(styles.mappingRow, needed && styles.missingMapping)} key={name}>
              <div>
                <strong>{name}</strong>{required && <span {...stylex.props(styles.cellErrorText)}> *</span>}
                <div {...stylex.props(styles.kindP)}>{column.displayType || column.type}</div>
              </div>
              {automatic ? <span {...stylex.props(styles.kindP)}>{fallback(column)}</span> : (
                <select title={source === undefined ? fallback(column) : preview.names[source]} aria-label={name} required={required} className={cn(styles.selectControl, needed && styles.missingSelect)}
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
              <div className={cn(styles.label3, source === undefined && styles.hideOnMobile)}>
                {source === undefined ? '—' : <><span {...stylex.props(styles.mobileLabel)}>Sample · </span><SourceValue json={json} row={0} source={source} value={preview.rows[0][source]} issue={firstError} /></>}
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
      <p {...stylex.props(styles.transactionHint)}>Insert only. If any row fails, the entire import rolls back.</p>
      {selection && selection.selected.length > 1 && (
        <div {...stylex.props(styles.sheetTabs)}>
          {selection.selected.map((s, i) => (
            <Button key={s.name} variant="outline" aria-pressed={s === sheet} onClick={() => setIndex(i)}
              xstyle={[styles.sheetTab, s === sheet && styles.activeSheet]}>
              <Sheet /> {s.name} · {rowCount(s.rowNumbers.length - 1)}
            </Button>
          ))}
        </div>
      )}
      <Preview names={mapped} json={json} rows={rows} count={shown.count}
        sources={sources} sheet={sheet} header={selection?.header} />
      <NullCounts plan={plan} />
      {!!omitted.length && (
        <dl {...stylex.props(styles.dl)}>
          {omitted.map(c => (
            <div {...stylex.props(styles.columnDetails)} key={c.name}>
              <dt {...stylex.props(styles.muted)}>{c.name}</dt><dd>{fallback(c)}</dd>
            </div>
          ))}
        </dl>
      )}
      {selection?.selected.some(s => s.hasFormulas) && (
        <p {...stylex.props(styles.formulaWarning)}>Saved formula results may be out of date. Recalculate and save in Excel to refresh them.</p>
      )}
      {!!skipped.length && <p {...stylex.props(styles.skippedP)}>Skipped {json ? 'keys' : 'columns'} — {skipped.join(', ')}</p>}
    </>
  )
}
