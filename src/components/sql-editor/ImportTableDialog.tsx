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
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from '../ui/dialog'
import { FileStep, MappingStep, ReviewStep } from './ImportSteps'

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
      <DialogPopup className="sm:max-w-[680px] max-sm:w-[calc(100%+2rem)]" portalClassName="relative z-[101]" showCloseButton={!busy} finalFocus={() => trigger}>
        <DialogHeader className="pb-4 max-sm:px-4">
          <DialogTitle ref={title} tabIndex={-1} className="pr-6 text-lg font-semibold break-all outline-none max-sm:text-base">
            Import data <span className="text-muted-foreground">/</span> {target.schema}.{target.table}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-1.5 text-[13px] break-all">
            <Database className="size-3.5 shrink-0" />{connection?.name || target.connectionId}
            <ChevronRight className="size-3 shrink-0" />{target.database}
          </DialogDescription>
        </DialogHeader>
        <ol className="flex gap-2 border-b px-3 sm:px-6">
          {steps.map((label, i) => {
            const passed = i < index || outcome === 'success'
            return (
              <li key={label} aria-current={label === step ? 'step' : undefined}
                className={cn('-mb-px flex flex-auto items-center justify-center gap-1 border-b-2 border-transparent pb-3 text-xs whitespace-nowrap text-muted-foreground sm:flex-1 sm:gap-2 sm:text-[13px]',
                  label === step && 'border-primary font-semibold text-primary')}>
                <span className={cn('grid size-5 place-items-center rounded-full border text-[11px]',
                  passed ? 'border-green-200 bg-green-50 text-green-800' : label === step && 'border-primary bg-primary text-white')}>
                  {passed ? <Check className="size-3.5" /> : i + 1}
                </span>
                {label}
              </li>
            )
          })}
        </ol>
        <div className="min-h-0 overflow-y-auto px-4 py-5 text-[13px] [overflow-wrap:anywhere] sm:px-6" ref={panel}>
          {outcome ? (
            <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
              {busy ? <Loader2 className="size-7 motion-safe:animate-spin text-primary" /> : outcome === 'success'
                ? <CheckCircle2 className="size-7 text-green-700" /> : <AlertCircle className="size-7 text-amber-700" />}
              <strong className="text-base">{status[outcome]}</strong>
              {outcome !== 'success' && outcome !== 'cancelled' && message && <p>{message}</p>}
              {outcome === 'failed' && <p className="text-muted-foreground">Check the mapping or correct the file and choose it again.</p>}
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
              {upload?.error && <p role="alert" className="mt-3 text-destructive">{upload.error}</p>}
              {reading && <p role="status">Reading file… <Button variant="link" onClick={() => chooseFile()}>Cancel reading</Button></p>}
              {isError && <p role="alert">Could not load the columns. <Button variant="link" onClick={() => refetch()}>Retry</Button></p>}
              {!isLoading && !isError && !columns.some(c => !c.automatic) && <p role="alert">This table has no writable columns.</p>}
              {step === 'Map columns' && !missing.length && !mapping.size && <p role="alert">Map at least one column to continue.</p>}
            </>
          )}
        </div>
        <DialogFooter className="flex-row flex-wrap items-center justify-end max-sm:px-3 max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs">
          {!outcome && step === 'File' && selection && selection.selected.length > 1 && (
            <span role="status" className="self-center text-xs text-primary max-sm:mr-auto">{rowCount(count)} selected</span>
          )}
          {!outcome && <DialogClose render={<Button variant="ghost" className="mr-auto" />}>Cancel</DialogClose>}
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
