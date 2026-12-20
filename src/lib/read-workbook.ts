import { Uint8ArrayReader, ZipReader, type FileEntry } from '@zip.js/zip.js/lib/zip-core-native.js'
import { SaxesParser } from 'saxes'
import { maxCsvBytes, type CsvRow } from './csv-import'
import { columnLetter, type ExcelIssue, type Workbook, type Worksheet } from './excel-import'

type Attributes = Record<string, string>
type XmlHandler = {
  open?: (tag: string, attrs: Attributes) => void
  close?: (tag: string) => void
  text?: (value: string) => void
}

const MiB = 1024 * 1024
const encoder = new TextEncoder()
const local = (name: string) => name.slice(name.indexOf(':') + 1)
const decode = (s: string) => s.replace(/_x([\da-f]{4})_/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))

export class WorkbookError extends Error {}

function check(ok: unknown, message = 'Invalid worksheet data. Save a new .xlsx copy and try again.'): asserts ok {
  if (!ok) throw new WorkbookError(message)
}

type DateFormat = 'date' | 'time' | 'datetime' | undefined

function dateFormat(id: number, custom?: string): DateFormat {
  if (id === 22) return 'datetime'
  if (id === 32 || id === 33) return 'time'
  if (id >= 14 && id <= 17 || id >= 27 && id <= 36 || id >= 50 && id <= 58) return 'date'
  if (id >= 18 && id <= 21 || id === 45 || id === 47) return 'time'
  // Ignore quoted literals, colors, locale codes, escapes and spacing or fill characters.
  const code = custom?.split(';')[0].replace(/"[^"]*"|[\\_*].|\[[^\]]*\]/g, '') ?? ''
  if (/\[[hms]+\]/i.test(custom ?? '')) return // elapsed duration, keep the numeric value
  const time = /[hs]/i.test(code)
  if (/[yd]/i.test(code)) return time ? 'datetime' : 'date'
  if (time) return 'time'
  // With no hours or seconds, m through mmmmm denote the month.
  if (/m/i.test(code)) return 'date'
}

function dateValue(raw: string, format: DateFormat, epoch1904: boolean) {
  const serial = Number(raw)
  if (!format || !Number.isFinite(serial)) return raw
  const days = Math.floor(serial)
  if (!epoch1904 && days === 60 && format !== 'time') return null // fictitious 1900-02-29
  const epoch = epoch1904 ? 24107 : days < 60 ? 25568 : 25569
  const date = new Date(Math.round((serial - epoch) * 86_400_000))
  if (!Number.isFinite(date.valueOf())) return null
  const iso = date.toISOString().replace(/(\.000)?Z$/, '')
  if (format === 'time' && days === 0) return iso.slice(11)
  if (format === 'date' && iso.endsWith('T00:00:00')) return iso.slice(0, 10)
  return iso.replace('T', ' ')
}

function field(value: string | null) {
  if (value === null) return ''
  return !value || /[",\n\r]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
}

interface Context {
  strings: string[]
  formats: DateFormat[]
  epoch1904: boolean
  rowsLeft: number
  charsLeft: number
}

// Keep only a six-row sample (including a possible header), source row numbers
// and normalized text. Worksheet dimensions can cover millions of empty cells.
function worksheet(name: string, ctx: Context) {
  const sample: CsvRow[] = []
  const numbers: number[] = []
  const lines: string[] = []
  const widths: number[] = []
  // The first nonempty row can be toggled between header and data after parsing.
  const firstRowIssues: ExcelIssue[] = []
  const dataIssues = new Map<number, ExcelIssue>()
  const sampleFormulas = new Set<string>()
  const sampleErrors = new Set<string>()
  let hasFormulas = false
  let width = 0
  let row: CsvRow = []
  let line = 0
  let column = -1
  let type = ''
  let format: DateFormat
  let raw = ''
  let present = false
  let formula = false
  let capture = false
  let phonetic = false
  let inData = false

  function cell() {
    let value: string | null = raw
    let reason = ''
    if (type === 'e') reason = 'Excel cell error'
    else if (formula && (!present || (!raw && type !== 'str'))) reason = 'No saved formula result'
    else if (!present) return
    else if (type === 's') {
      check(/^\d+$/.test(raw) && ctx.strings[Number(raw)] !== undefined)
      value = ctx.strings[Number(raw)]
    } else if (type === 'b') {
      check(['1', '0', 'true', 'false'].includes(raw))
      value = raw === '1' || raw === 'true' ? 'TRUE' : 'FALSE'
    } else if (type === 'inlineStr' || type === 'str') value = decode(raw)
    else if (type === 'n') {
      if (!raw) return
      value = dateValue(raw, format, ctx.epoch1904)
      if (value === null) reason = 'Invalid Excel date'
    } else check(type === 'd', 'Unsupported Excel cell type. Save the values as CSV.')
    if (value?.includes('\0')) reason = 'Unsupported zero byte'
    if (reason) {
      if (numbers.length < 6) sampleErrors.add(columnLetter(column) + line)
      if (!numbers.length) firstRowIssues.push({ column, row: line, reason })
      else if (!dataIssues.has(column)) dataIssues.set(column, { column, row: line, reason })
      value = null
    }
    if (formula && numbers.length < 6) sampleFormulas.add(columnLetter(column) + line)
    ctx.charsLeft -= value?.length ?? 0
    check(ctx.charsLeft >= 0, 'Too much worksheet data. Split the workbook into smaller files.')
    row[column] = value
  }

  const handler: XmlHandler = {
    open(tag, a) {
      if (tag === 'sheetData') inData = true
      if (!inData) return
      if (tag === 'row') {
        const next = a.r ? Number(a.r) : line + 1
        check(Number.isInteger(next) && next > line && next <= 1_048_576)
        line = next
        row = []
        column = -1
      } else if (tag === 'c') {
        let next = column + 1
        if (a.r) {
          const ref = /^([A-Z]{1,3})(\d+)$/.exec(a.r)
          check(ref && Number(ref[2]) === line)
          next = [...ref[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1
        }
        check(next > column)
        column = next
        type = a.t || 'n'
        format = ctx.formats[Number(a.s ?? 0)]
        formula = present = false
        raw = ''
      } else if (tag === 'f') formula = hasFormulas = true
      else if (tag === 'rPh') phonetic = true
      else if (tag === 'v' || (tag === 't' && !phonetic && type === 'inlineStr')) capture = present = true
    },
    text(s) { if (capture) raw += s },
    close(tag) {
      if (tag === 'sheetData') inData = false
      if (!inData) return
      if (tag === 'rPh') phonetic = false
      if (tag === 't' || tag === 'v') capture = false
      if (tag === 'c') cell()
      if (tag !== 'row' || !row.length) return
      check(--ctx.rowsLeft >= 0, 'Too many worksheet rows. Split the workbook into smaller files.')
      width = Math.max(width, row.length)
      check(width <= 1600, 'A worksheet exceeds 1,600 columns. Remove unused columns and try again.')
      // Include the empty fields before and between sparse cells.
      ctx.charsLeft -= row.length
      check(ctx.charsLeft >= 0, 'Too much worksheet data. Split the workbook into smaller files.')
      numbers.push(line)
      widths.push(row.length)
      lines.push(row.map(field).join(','))
      if (sample.length < 6) sample.push(row)
    },
  }

  function finish(): Worksheet {
    // Pad sparse rows only after discovering the real width. Bound expansion
    // before allocating padding for a stray cell far to the right.
    check(width * lines.length <= 32 * MiB, 'Worksheet is too wide. Remove unused columns and try again.')
    for (let i = 0; i < lines.length; i++) {
      const padding = width - widths[i]
      ctx.charsLeft -= padding
      check(ctx.charsLeft >= 0, 'Too much worksheet data. Split the workbook into smaller files.')
      lines[i] += ','.repeat(padding) + '\n'
    }
    const csv = lines.join('')
    const header = lines[0] ?? ''
    return {
      name, csv, sample: sample.map(r => Array.from({ length: width }, (_, i) => r[i] ?? null)),
      rowNumbers: Uint32Array.from(numbers), firstRowIssues, dataIssues: [...dataIssues.values()],
      hasFormulas, sampleFormulas, sampleErrors,
      bytes: encoder.encode(csv).length, headerLength: header.length, headerBytes: encoder.encode(header).length,
    }
  }
  return { handler, finish }
}

export async function readWorkbook(bytes: Uint8Array): Promise<Workbook> {
  check(bytes.length <= maxCsvBytes, 'Choose a workbook up to 10 MiB.')
  const zip = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false, checkSignature: true })
  const parts = new Map<string, FileEntry>()
  let remaining = 128 * MiB
  async function parse(path: string, handler: XmlHandler) {
    const file = parts.get(path)
    check(file && !file.encrypted, 'Choose an unencrypted .xlsx workbook.')
    check(file.uncompressedSize <= remaining, 'Workbook exceeds the 128 MiB expanded XML limit.')
    const parser = new SaxesParser({ xmlns: false })
    let depth = 0
    parser.on('doctype', () => { throw new WorkbookError('Unsupported workbook XML declaration.') })
    parser.on('opentag', node => {
      check(++depth <= 64)
      handler.open?.(local(node.name), node.attributes)
    })
    parser.on('closetag', node => { depth--; handler.close?.(local(node.name)) })
    parser.on('text', text => handler.text?.(text))
    parser.on('cdata', text => handler.text?.(text))
    const decoder = new TextDecoder('utf-8', { fatal: true })
    await file.getData(new WritableStream<Uint8Array>({
      write(chunk) {
        remaining -= chunk.length
        check(remaining >= 0, 'Workbook exceeds the 128 MiB expanded XML limit.')
        parser.write(decoder.decode(chunk, { stream: true }))
      },
    }))
    parser.write(decoder.decode()).close()
  }

  try {
    for await (const entry of zip.getEntriesGenerator()) {
      if (entry.directory) continue
      check(parts.size < 4096 && !parts.has(entry.filename), 'Invalid or oversized workbook archive.')
      parts.set(entry.filename, entry)
    }
    check(!parts.has('xl/vbaProject.bin'), 'Choose an .xlsx workbook without macros.')
    const references = new Map<string, string>()
    await parse('xl/_rels/workbook.xml.rels', { open(tag, a) {
      if (tag !== 'Relationship' || a.TargetMode === 'External') return
      if (a.Type.endsWith('/worksheet')) {
        const path = a.Target.startsWith('/') ? a.Target.slice(1) : 'xl/' + a.Target
        check(path.startsWith('xl/') && !path.includes('..'))
        references.set(a.Id, path)
      }
    } })
    const ctx: Context = { strings: [], formats: [], epoch1904: false, rowsLeft: 2_100_000, charsLeft: 32 * MiB }
    const visible = new Map<string, string>()
    let hidden = 0
    await parse('xl/workbook.xml', { open(tag, a) {
      if (tag === 'workbookPr') ctx.epoch1904 = a.date1904 === '1' || a.date1904 === 'true'
      if (tag !== 'sheet') return
      const id = Object.keys(a).find(k => local(k) === 'id')
      const path = id && references.get(a[id])
      if (!path) return // chart sheets
      if (a.state && a.state !== 'visible') { hidden++; return }
      check(a.name && !visible.has(a.name) && visible.size < 256)
      visible.set(a.name, path)
    } })
    check(visible.size, 'No visible worksheets found.')

    if (parts.has('xl/styles.xml')) {
      const formats = new Map<number, string>()
      let styles = false
      await parse('xl/styles.xml', {
        open(tag, a) {
          if (tag === 'numFmt') formats.set(+a.numFmtId, a.formatCode)
          if (tag === 'cellXfs') styles = true
          if (styles && tag === 'xf') ctx.formats.push(dateFormat(+a.numFmtId, formats.get(+a.numFmtId)))
        },
        close(tag) { if (tag === 'cellXfs') styles = false },
      })
    }
    if (parts.has('xl/sharedStrings.xml')) {
      let value = ''
      let phonetic = false
      let capture = false
      await parse('xl/sharedStrings.xml', {
        open(tag) {
          if (tag === 'si') value = ''
          if (tag === 'rPh') phonetic = true
          if (tag === 't' && !phonetic) capture = true
        },
        text(s) { if (capture) value += s },
        close(tag) {
          if (tag === 't') capture = false
          if (tag === 'rPh') phonetic = false
          if (tag === 'si') {
            check(ctx.strings.length < 1_000_000 && value.length <= 327_670)
            ctx.strings.push(decode(value))
          }
        },
      })
    }

    const sheets: Worksheet[] = []
    for (const [name, path] of visible) {
      const sheet = worksheet(name, ctx)
      await parse(path, sheet.handler)
      sheets.push(sheet.finish())
    }
    return { sheets, hidden }
  } finally {
    await zip.close()
  }
}
