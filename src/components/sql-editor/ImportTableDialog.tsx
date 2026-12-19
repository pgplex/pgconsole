import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Code, ConnectError } from '@connectrpc/connect'
import { AlertCircle, ArrowRight, Check, CheckCircle2, ChevronRight, Database, Loader2, Upload } from 'lucide-react'
import { queryKeys, useColumns, useConnections } from '@/hooks/useQuery'
import { queryClient } from '@/lib/connect-client'
import { createId } from '@/lib/create-id'
import { csvRecords, detectDelimiter, maxCsvBytes, previewCsv, rowCount, type Mapping } from '@/lib/csv-import'
import type { TableTarget } from '@/lib/table-export'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from '../ui/dialog'
import { CsvFileStep, CsvMappingStep, CsvReviewStep } from './CsvImportSteps'

interface Props {
  target: TableTarget
  trigger: HTMLElement
  onClose: () => void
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
  const [file, setFile] = useState<{ name: string; text: string; detected: string }>()
  const [reading, setReading] = useState(false)
  const [fileError, setFileError] = useState('')
  const [header, setHeader] = useState<boolean>()
  const [delimiter, setDelimiter] = useState(',')
  const [custom, setCustom] = useState<Mapping>()
  const [outcome, setOutcome] = useState<Outcome>()
  const [message, setMessage] = useState('')
  const reader = useRef(0)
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
    const id = ++reader.current
    setStep('File')
    setOutcome(undefined)
    setFile(undefined)
    setFileError('')
    setReading(false)
    setHeader(undefined)
    setCustom(undefined)
    if (!next) return
    if (next.size > maxCsvBytes) {
      setFileError(`Choose a CSV file up to ${maxCsvBytes / 1024 / 1024} MiB.`)
      return
    }
    setReading(true)
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await next.arrayBuffer())
      if (reader.current !== id) return
      const detected = detectDelimiter(text)
      setDelimiter(detected)
      setFile({ name: next.name, text, detected })
    } catch {
      if (reader.current === id) setFileError('Could not read this file. Save it as UTF-8 and try again.')
    } finally {
      if (reader.current === id) setReading(false)
    }
  }

  const { preview, hasHeader, parseError } = useMemo(() => {
    if (!file) return {}
    let hasHeader = header ?? false
    try {
      const first = csvRecords(file.text, delimiter).next().value
      hasHeader = header ?? columns.some(c => first?.includes(c.name))
      return { preview: previewCsv(file.text, delimiter, hasHeader), hasHeader }
    } catch (error) {
      return { hasHeader, parseError: (error as Error).message }
    }
  }, [file, delimiter, header, columns])

  const mapping: Mapping = new Map()
  const missing: string[] = []
  for (const c of columns) {
    if (c.automatic) continue
    const source = (custom ?? preview?.matches)?.get(c.name)
    if (source !== undefined) mapping.set(c.name, source)
    else if (!c.nullable && !c.defaultValue) missing.push(c.name)
  }
  const used = new Set(mapping.values())
  const skipped = preview?.names.filter((_, i) => !used.has(i)) ?? []
  const ready = preview && !isError && mapping.size > 0 && !missing.length

  async function submit() {
    if (!file || !preview || !ready || active.current) return
    const queryId = createId()
    active.current = queryId
    setMessage('')
    setOutcome('uploading')
    try {
      const stream = queryClient.importCsv({
        ...target, queryId, csv: file.text, header: hasHeader, delimiter, rowCount: preview.count,
        mapping: [...mapping].map(([column, source]) => ({ column, source })),
      })
      for await (const result of stream) {
        if (result.started) {
          setOutcome('running')
          continue
        }
        if (result.error) {
          setMessage(result.error)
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
    uploading: 'Uploading CSV…', running: 'Importing rows…', cancelling: 'Cancelling import…',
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
              {outcome === 'failed' && <p className="text-muted-foreground">Check the mapping or correct the CSV and choose it again.</p>}
            </div>
          ) : (
            <>
              {step === 'File' && <CsvFileStep file={file?.name} onFile={chooseFile} preview={preview} error={fileError || parseError}
                detected={file?.detected ?? ''} delimiter={delimiter} setDelimiter={d => { setDelimiter(d); setCustom(undefined) }}
                header={header ?? hasHeader ?? false} setHeader={checked => { setHeader(checked); setCustom(undefined) }} />}
              {step === 'Map columns' && preview && <CsvMappingStep {...{ columns, preview, mapping, skipped, missing }} onChange={setCustom} />}
              {step === 'Review' && preview && file && <CsvReviewStep file={file.name} {...{ columns, preview, mapping, skipped }} />}
              {reading && <p role="status">Reading CSV…</p>}
              {isError && <p role="alert">Could not load the columns. <Button variant="link" onClick={() => refetch()}>Retry</Button></p>}
              {!isLoading && !isError && !columns.some(c => !c.automatic) && <p role="alert">This table has no writable columns.</p>}
              {step === 'Map columns' && !missing.length && !mapping.size && <p role="alert">Map at least one column to continue.</p>}
            </>
          )}
        </div>
        <DialogFooter className="flex-row justify-end max-sm:px-3 max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs">
          {!outcome && <DialogClose render={<Button variant="ghost" className="mr-auto" />}>Cancel</DialogClose>}
          {!outcome && step !== 'File' && <Button variant="outline" onClick={() => setStep(steps[index - 1])}>Back</Button>}
          {!outcome && step === 'File' && (
            <Button disabled={!preview || isError || !columns.some(c => !c.automatic)} onClick={() => setStep('Map columns')}>Map columns <ArrowRight /></Button>
          )}
          {!outcome && step === 'Map columns' && <Button disabled={!ready} onClick={() => setStep('Review')}>Review <ArrowRight /></Button>}
          {!outcome && step === 'Review' && preview && <Button disabled={!ready} onClick={submit}><Upload />Import {rowCount(preview.count)}</Button>}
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
