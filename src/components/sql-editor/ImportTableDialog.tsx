import * as stylex from '@stylexjs/stylex'
import selectors from './ImportTableDialog.module.css'
import { cn } from '@/lib/utils'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Code, ConnectError } from '@connectrpc/connect'
import { AlertCircle, ArrowRight, Check, CheckCircle2, ChevronRight, Database, Loader2, Upload } from 'lucide-react'
import { queryKeys, useColumns, useConnections } from '@/hooks/useQuery'
import { queryClient } from '@/lib/connect-client'
import { createId } from '@/lib/create-id'
import { csvRecords, detectDelimiter, maxCsvBytes, previewCsv, rowCount, type Mapping } from '@/lib/csv-import'
import { selectedCsv, selectSheets, sourceAddress, type Workbook } from '@/lib/excel-import'
import { jsonAddress, mapJson, type JsonData, type JsonMapping } from '@/lib/json-import'
import type { TableTarget } from '@/lib/table-export'
import { Button } from '../ui/button'
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from '../ui/dialog'
import { FileStep, MappingStep, ReviewStep } from './ImportSteps'

const styles = stylex.create({
  dialogPopup: {
    maxWidth: { default: '32rem', '@media (width >= 40rem)': '680px' },
    width: { default: '100%', '@media (width < 40rem)': 'calc(100% + 2rem)' },
  },
  portal: { position: 'relative', zIndex: 101 },
  dialogHeader: {
    paddingBottom: '1rem',
    paddingInline: { default: null, '@media (width < 40rem)': '1rem' },
  },
  title: {
    paddingRight: '1.5rem',
    fontSize: { default: '1.125rem', '@media (width < 40rem)': '1rem' },
    lineHeight: { default: 'var(--line-height-lg)', '@media (width < 40rem)': 1.5 },
    fontWeight: 600,
    wordBreak: 'break-all',
    outlineStyle: 'none',
  },
  muted: { color: 'var(--muted-foreground)' },
  dialogDescription: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    lineHeight: 1.5, fontSize: '13px',
    wordBreak: 'break-all',
  },
  icon14Fixed: { width: '0.875rem', height: '0.875rem', flexShrink: 0 },
  icon12Fixed: { width: '0.75rem', height: '0.75rem', flexShrink: 0 },
  steps: {
    display: 'flex',
    gap: '0.5rem',
    borderBottomWidth: '1px',
    paddingInline: { default: '0.75rem', '@media (width >= 40rem)': '1.5rem' },
  },
  step: {
    marginBottom: '-1px',
    display: 'flex',
    flex: { default: 'auto', '@media (width >= 40rem)': '1 1 0%' },
    alignItems: 'center',
    justifyContent: 'center',
    gap: { default: '0.25rem', '@media (width >= 40rem)': '0.5rem' },
    borderBottomWidth: '2px',
    borderColor: 'transparent',
    paddingBottom: '0.75rem',
    fontSize: { default: '0.75rem', '@media (width >= 40rem)': '13px' },
    lineHeight: 'var(--line-height-xs)',
    whiteSpace: 'nowrap',
    color: 'var(--muted-foreground)',
  },
  currentStep: { borderColor: 'var(--primary)', fontWeight: 600, color: 'var(--primary)' },
  stepNumber: {
    display: 'grid',
    width: '1.25rem',
    height: '1.25rem',
    placeItems: 'center',
    borderRadius: '9999px',
    borderWidth: '1px',
    fontSize: '11px',
  },
  completedNumber: {
    borderColor: 'var(--color-green-200)',
    backgroundColor: 'var(--color-green-50)',
    color: 'var(--color-green-800)',
  },
  activeNumber: {
    borderColor: 'var(--primary)',
    backgroundColor: 'var(--primary)',
    color: 'var(--color-white)',
  },
  icon14: { width: '0.875rem', height: '0.875rem' },
  scrollRegion: {
    minHeight: '0',
    overflowY: 'auto',
    paddingInline: { default: '1rem', '@media (width >= 40rem)': '1.5rem' },
    paddingBlock: '1.25rem',
    fontSize: '13px',
    overflowWrap: 'anywhere',
  },
  statusBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.75rem',
    paddingBlock: '2rem',
    textAlign: 'center',
  },
  loader2: {
    width: '1.75rem',
    height: '1.75rem',
    color: 'var(--primary)',
    animation: {
      default: null,
      '@media (prefers-reduced-motion: no-preference)': 'spin 1s linear infinite',
    },
  },
  checkCircle2: { width: '1.75rem', height: '1.75rem', color: 'var(--color-green-700)' },
  alertCircle: { width: '1.75rem', height: '1.75rem', color: 'var(--color-amber-700)' },
  strong: { fontSize: '1rem', lineHeight: 1.5 },
  alertP: { marginTop: '0.75rem', color: 'var(--destructive)' },
  dialogFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingInline: { default: '1.5rem', '@media (width < 40rem)': '0.75rem' },
  },
  statusText: {
    alignSelf: 'center',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--primary)',
    marginRight: { default: null, '@media (width < 40rem)': 'auto' },
  },
  button: { marginRight: 'auto' },
})

interface Props {
  target: TableTarget
  trigger: HTMLElement
  onClose: () => void
}

type JsonFile = { name: string; text: string; json: JsonData }
type ImportFile = JsonFile | { name: string; text: string; detected: string } | { name: string; book: Workbook }

function jsonWorker() {
  return new Worker(new URL('../../lib/json-import.worker.ts', import.meta.url), { type: 'module' })
}

// Convert only when the mapping is known. Never submit the result of an older mapping.
function useJsonUpload(file?: JsonFile, plan?: JsonMapping) {
  const [result, setResult] = useState<{ plan: JsonMapping; csv?: string; error?: string }>()
  useEffect(() => {
    if (!file || !plan || plan.issue || !plan.fields.length) return
    const task = jsonWorker()
    task.onmessage = e => { setResult({ plan, ...e.data }); task.terminate() }
    task.onerror = () => { setResult({ plan, error: 'Could not prepare the JSON data.' }); task.terminate() }
    task.postMessage({ text: file.text, lines: !!file.json.lines, fields: plan.fields })
    return () => task.terminate()
  }, [file, plan])
  return result?.plan === plan ? result : undefined
}

type Step = 'File' | 'Map columns' | 'Review'
const steps: Step[] = ['File', 'Map columns', 'Review']
type Outcome = 'uploading' | 'running' | 'cancelling' | 'success' | 'failed' | 'cancelled' | 'uncertain'
const unknownOutcome = 'Check the destination table before trying again. The server may have committed the import.'

export function ImportTableDialog({ target, trigger, onClose }: Props) {
  const cache = useQueryClient()
  const { data: connections } = useConnections()
  const connection = connections?.find(c => c.id === target.connectionId)
  const { data: columns = [], isError, isLoading, refetch } = useColumns(target, target.schema, target.table)
  const [step, setStep] = useState<Step>('File')
  const [file, setFile] = useState<ImportFile>()
  const [sheet, setSheet] = useState(0)
  const [combine, setCombine] = useState(false)
  const worker = useRef<Worker | null>(null)
  const reader = useRef(0)
  useEffect(() => () => {
    reader.current++
    worker.current?.terminate()
  }, [])
  const [reading, setReading] = useState(false)
  const [fileError, setFileError] = useState('')
  const [header, setHeader] = useState<boolean>()
  const [delimiter, setDelimiter] = useState(',')
  const [custom, setCustom] = useState<Mapping>()
  const [outcome, setOutcome] = useState<Outcome>()
  const [message, setMessage] = useState('')
  const active = useRef('')
  const title = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const busy = outcome === 'uploading' || outcome === 'running' || outcome === 'cancelling'
  const index = steps.indexOf(step)

  useEffect(() => {
    panel.current?.scrollTo(0, 0)
    title.current?.focus()
  }, [step, outcome])

  async function chooseFile(next?: File) {
    worker.current?.terminate()
    worker.current = null
    const id = ++reader.current
    setStep('File')
    setOutcome(undefined)
    setFile(undefined)
    setFileError('')
    setReading(false)
    setHeader(undefined)
    setCombine(false)
    setSheet(0)
    setCustom(undefined)
    if (!next) return
    if (/\.(xls|xlsm|xlsb|ods)$/i.test(next.name)) {
      setFileError('Save this spreadsheet as an .xlsx workbook or UTF-8 CSV and try again.')
      return
    }
    if (next.size > maxCsvBytes) {
      setFileError(`Choose a file up to ${maxCsvBytes / 1024 / 1024} MiB.`)
      return
    }
    setReading(true)
    const excel = /\.xlsx$/i.test(next.name)
    try {
      const bytes = new Uint8Array(await next.arrayBuffer())
      if (reader.current !== id) return
      const json = /\.(json|jsonl|ndjson)$/i.test(next.name)
      const text = excel ? '' : new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (excel || json) {
        const task = excel
          ? new Worker(new URL('../../lib/workbook.worker.ts', import.meta.url), { type: 'module' })
          : jsonWorker()
        worker.current = task
        const finish = (data?: { workbook?: Workbook; json?: JsonData; error?: string }) => {
          task.terminate()
          if (reader.current !== id) return
          worker.current = null
          setReading(false)
          if (data?.workbook) {
            setSheet(Math.max(0, data.workbook.sheets.findIndex(s => s.rowNumbers.length > 0)))
            setFile({ name: next.name, book: data.workbook })
          } else if (data?.json) setFile({ name: next.name, text, json: data.json })
          else setFileError(data?.error || 'Could not read this file.')
        }
        task.onmessage = e => finish(e.data)
        task.onerror = () => finish()
        if (excel) task.postMessage(bytes, [bytes.buffer])
        else task.postMessage({ text, lines: /\.(jsonl|ndjson)$/i.test(next.name) })
        return
      }
      const detected = detectDelimiter(text)
      setDelimiter(detected)
      setFile({ name: next.name, text, detected })
    } catch {
      if (reader.current === id) setFileError(excel ? 'Could not read this Excel workbook.' : 'Could not read this file. Save it as UTF-8 and try again.')
    } finally {
      if (reader.current === id && !worker.current) setReading(false)
    }
  }

  const { preview, hasHeader, parseError, selection } = useMemo(() => {
    if (!file) return {}
    if ('json' in file) return { preview: file.json.preview }
    if ('book' in file) {
      const first = file.book.sheets[sheet].sample[0]
      const hasHeader = header ?? columns.some(c => first?.includes(c.name))
      const selection = selectSheets(file.book, sheet, hasHeader, combine)
      return { preview: selection.preview, selection, hasHeader, parseError: selection.error }
    }
    let hasHeader = header ?? false
    try {
      const first = csvRecords(file.text, delimiter).next().value
      hasHeader = header ?? columns.some(c => first?.includes(c.name))
      return { preview: previewCsv(file.text, delimiter, hasHeader), hasHeader }
    } catch (error) {
      return { hasHeader, parseError: (error as Error).message }
    }
  }, [file, delimiter, header, columns, sheet, combine])

  const { mapping, missing } = useMemo(() => {
    const mapping: Mapping = new Map()
    const missing: string[] = []
    for (const c of columns) {
      if (c.automatic) continue
      const source = (custom ?? preview?.matches)?.get(c.name)
      if (source !== undefined) mapping.set(c.name, source)
      else if (!c.nullable && !c.defaultValue) missing.push(c.name)
    }
    return { mapping, missing }
  }, [columns, custom, preview])
  const jsonFile = file && 'json' in file ? file : undefined
  const json = jsonFile?.json
  const plan = useMemo(() => json && mapJson(json, columns, mapping), [json, columns, mapping])
  const upload = useJsonUpload(jsonFile, step === 'Review' ? plan : undefined)
  const used = new Set(mapping.values())
  const skipped = preview?.names.filter((_, i) => !used.has(i)) ?? []
  const blocked = selection?.issues.find(issue => used.has(issue.column))
  const ready = preview && !parseError && !blocked && !plan?.issue && !isError && mapping.size > 0 && !missing.length
  const count = selection?.count ?? preview?.count ?? 0

  async function submit() {
    if (!file || !preview || !ready || active.current) return
    const csv = selection ? selectedCsv(selection) : 'detected' in file ? file.text : upload?.csv
    if (!csv) return
    const queryId = createId()
    active.current = queryId
    setMessage('')
    setOutcome('uploading')
    try {
      const stream = queryClient.importCsv({
        ...target, queryId, rowCount: count, csv,
        header: 'detected' in file && hasHeader, delimiter: 'detected' in file ? delimiter : ',',
        mapping: plan ? plan.fields.map(({ column }, source) => ({ column, source }))
          : [...mapping].map(([column, source]) => ({ column, source })),
      })
      for await (const result of stream) {
        if (result.started) {
          setOutcome('running')
          continue
        }
        if (result.error) {
          const { failedRow, failedSource } = result
          const address = json ? jsonAddress(json, failedRow, failedSource === undefined ? undefined : plan?.fields[failedSource]?.key)
            : selection && sourceAddress(selection, failedRow, failedSource)
          // JSON Lines can include blank lines. Show only the physical file location.
          const prefix = 'Data row ' + failedRow
          if (json && address && result.error.startsWith(prefix)) {
            const detail = result.error.slice(prefix.length)
            setMessage(address + detail.replace(/^ · /, ' → '))
          } else {
            setMessage(address ? address + ' — ' + result.error : result.error)
          }
          setOutcome(result.uncertain ? 'uncertain' : result.cancelled ? 'cancelled' : 'failed')
        } else {
          setMessage(rowCount(result.rowCount) + ' imported')
          setOutcome('success')
          void cache.invalidateQueries({ queryKey: queryKeys.tableInfo(target, target.schema, target.table) })
        }
        return
      }
      throw new Error('Missing transaction result')
    } catch (error) {
      if (error instanceof ConnectError && [Code.InvalidArgument, Code.PermissionDenied, Code.Unauthenticated, Code.NotFound].includes(error.code)) {
        setMessage(error.rawMessage)
        setOutcome('failed')
      } else {
        setMessage(unknownOutcome)
        setOutcome('uncertain')
      }
    } finally {
      active.current = ''
      void cache.invalidateQueries({ queryKey: queryKeys.auditLog(target.connectionId) })
    }
  }

  async function cancel() {
    const queryId = active.current
    setOutcome('cancelling')
    try {
      // Keep the result stream open. Only the transaction knows if cancellation
      // arrived before COMMIT.
      if ((await queryClient.cancelQuery({ ...target, queryId })).cancelled) return
    } catch {
      // The import may still finish normally.
    }
    if (active.current === queryId) {
      setOutcome('running')
      setMessage('Could not confirm cancellation. Waiting for the import result.')
    }
  }

  const status = {
    uploading: 'Uploading data…', running: 'Importing rows…', cancelling: 'Cancelling import…',
    success: message, failed: 'Import failed. No rows inserted.', cancelled: 'Import cancelled. No rows inserted.',
    uncertain: 'Import status unknown',
  }

  return (
    <Dialog defaultOpen onOpenChange={(open, event) => { if (!open && busy) event.cancel() }}
      onOpenChangeComplete={open => { if (!open) onClose() }}>
      <DialogPopup xstyle={styles.dialogPopup} portalClassName={stylex.props(styles.portal).className} showCloseButton={!busy} finalFocus={() => trigger}>
        <DialogHeader xstyle={styles.dialogHeader}>
          <DialogTitle ref={title} tabIndex={-1} xstyle={styles.title}>
            Import data <span {...stylex.props(styles.muted)}>/</span> {target.schema}.{target.table}
          </DialogTitle>
          <DialogDescription xstyle={styles.dialogDescription}>
            <Database {...stylex.props(styles.icon14Fixed)} />{connection?.name || target.connectionId}
            <ChevronRight {...stylex.props(styles.icon12Fixed)} />{target.database}
          </DialogDescription>
        </DialogHeader>
        <ol {...stylex.props(styles.steps)}>
          {steps.map((label, i) => {
            const passed = i < index || outcome === 'success'
            return (
              <li key={label} aria-current={label === step ? 'step' : undefined}
                className={cn(styles.step, label === step && styles.currentStep)}>
                <span className={cn(styles.stepNumber, passed ? styles.completedNumber : label === step && styles.activeNumber)}>
                  {passed ? <Check {...stylex.props(styles.icon14)} /> : i + 1}
                </span>
                {label}
              </li>
            )
          })}
        </ol>
        <div {...stylex.props(styles.scrollRegion)} ref={panel}>
          {outcome ? (
            <div role="status" {...stylex.props(styles.statusBlock)}>
              {busy ? <Loader2 {...stylex.props(styles.loader2)} /> : outcome === 'success'
                ? <CheckCircle2 {...stylex.props(styles.checkCircle2)} /> : <AlertCircle {...stylex.props(styles.alertCircle)} />}
              <strong {...stylex.props(styles.strong)}>{status[outcome]}</strong>
              {outcome !== 'success' && outcome !== 'cancelled' && message && <p>{message}</p>}
              {outcome === 'failed' && <p {...stylex.props(styles.muted)}>Check the mapping or correct the file and choose it again.</p>}
            </div>
          ) : (
            <>
              {step === 'File' && <FileStep file={file?.name} onFile={chooseFile} preview={preview} error={fileError || parseError}
                json={json} selection={selection} combine={combine} setCombine={setCombine}
                onSheet={index => { setSheet(index); setHeader(undefined); setCustom(undefined); setCombine(false) }}
                detected={file && 'detected' in file ? file.detected : ''} delimiter={delimiter} setDelimiter={d => { setDelimiter(d); setCustom(undefined) }}
                header={header ?? hasHeader ?? false} setHeader={checked => { setHeader(checked); setCustom(undefined); setCombine(false) }} />}
              {step === 'Map columns' && preview && <MappingStep {...{ columns, preview, mapping, skipped, missing, selection, blocked, json, plan }} onChange={setCustom} />}
              {step === 'Review' && preview && file && <ReviewStep file={file.name} {...{ columns, preview, mapping, skipped, selection, json, plan }} />}
              {step === 'Review' && json && !upload && ready && <p role="status">Preparing rows…</p>}
              {upload?.error && <p role="alert" {...stylex.props(styles.alertP)}>{upload.error}</p>}
              {reading && <p role="status">Reading file… <Button variant="link" onClick={() => chooseFile()}>Cancel reading</Button></p>}
              {isError && <p role="alert">Could not load the columns. <Button variant="link" onClick={() => refetch()}>Retry</Button></p>}
              {!isLoading && !isError && !columns.some(c => !c.automatic) && <p role="alert">This table has no writable columns.</p>}
              {step === 'Map columns' && !missing.length && !mapping.size && <p role="alert">Map at least one column to continue.</p>}
            </>
          )}
        </div>
        <DialogFooter xstyle={[styles.dialogFooter, selectors.dialogFooter]}>
          {!outcome && step === 'File' && selection && selection.selected.length > 1 && (
            <span role="status" {...stylex.props(styles.statusText)}>{rowCount(count)} selected</span>
          )}
          {!outcome && <DialogClose render={<Button variant="ghost" xstyle={styles.button} />}>Cancel</DialogClose>}
          {!outcome && step !== 'File' && <Button variant="outline" onClick={() => setStep(steps[index - 1])}>Back</Button>}
          {!outcome && step === 'File' && (
            <Button disabled={!preview || !!parseError || isError || !columns.some(c => !c.automatic)} onClick={() => setStep('Map columns')}>Map columns <ArrowRight /></Button>
          )}
          {!outcome && step === 'Map columns' && <Button disabled={!ready} onClick={() => setStep('Review')}>Review <ArrowRight /></Button>}
          {!outcome && step === 'Review' && preview && <Button disabled={!ready || (!!json && !upload?.csv)} onClick={submit}><Upload />Import {rowCount(count)}</Button>}
          {busy && <Button variant="outline" disabled={outcome !== 'running'} onClick={cancel}>Cancel import</Button>}
          {(outcome === 'failed' || outcome === 'cancelled') && (
            <>
              <Button variant="outline" onClick={() => chooseFile()}>Change file</Button>
              <Button onClick={() => { setOutcome(undefined); setStep('Map columns') }}>Edit mapping</Button>
            </>
          )}
          {(outcome === 'success' || outcome === 'uncertain') && <DialogClose render={<Button />}>Done</DialogClose>}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  )
}
