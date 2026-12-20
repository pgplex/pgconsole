import { columnNames, maxCsvBytes, type CsvPreview, type CsvRow } from './csv-import'

export interface ExcelIssue {
  column: number
  row: number
  reason: string
}

export interface Worksheet {
  name: string
  sample: CsvRow[]
  rowNumbers: Uint32Array
  csv: string
  bytes: number
  headerLength: number
  headerBytes: number
  firstRowIssues: ExcelIssue[]
  dataIssues: ExcelIssue[]
  hasFormulas: boolean
  sampleFormulas: Set<string>
  sampleErrors: Set<string>
}

export interface Workbook {
  sheets: Worksheet[]
  hidden: number
}

export function columnLetter(index: number): string {
  return (index >= 26 ? columnLetter(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + index % 26)
}

export function sheetPreview(sheet: Worksheet, header: boolean): CsvPreview {
  const offset = Number(header)
  return {
    ...columnNames(sheet.sample[0] ?? [], header, columnLetter),
    count: Math.max(0, sheet.rowNumbers.length - offset),
    rows: sheet.sample.slice(offset, offset + 5),
  }
}

export function selectSheets(book: Workbook, index: number, header: boolean, combine: boolean) {
  const main = book.sheets[index]
  const preview = sheetPreview(main, header)
  const first = main.sample[0]
  // Positional matching is only safe with complete, unique, identical headers.
  const matching = header && preview.count && first.every(Boolean) && new Set(first).size === first.length
    ? book.sheets.filter(other => other !== main && other.rowNumbers.length > 1 &&
      first.length === other.sample[0].length && first.every((v, i) => v === other.sample[0][i]))
    : []
  const selected = [main, ...(combine ? matching : [])]
  const count = selected.reduce((n, s) => n + Math.max(0, s.rowNumbers.length - Number(header)), 0)
  const bytes = selected.reduce((n, s) => n + s.bytes - (header ? s.headerBytes : 0), 0)
  const issues = selected.flatMap(s => {
    const included = header ? s.dataIssues : [...s.firstRowIssues, ...s.dataIssues]
    return included.map(issue => ({
      ...issue, address: s.name + '!' + columnLetter(issue.column) + issue.row,
    }))
  })
  const error = !preview.count ? 'No data rows. Check the header setting or choose another worksheet.'
    : bytes > maxCsvBytes ? 'Selected data exceeds 10 MiB after conversion. Choose one worksheet or split the workbook.'
    : undefined
  return { book, main, matching, selected, count, header, preview, issues, error }
}

export type SheetSelection = ReturnType<typeof selectSheets>

export function selectedCsv({ selected, header }: SheetSelection) {
  return selected.map(s => header ? s.csv.slice(s.headerLength) : s.csv).join('')
}

export function sourceAddress({ selected, header }: SheetSelection, row: number, column?: number) {
  for (const sheet of selected) {
    const count = sheet.rowNumbers.length - Number(header)
    if (row > 0 && row <= count) {
      const line = sheet.rowNumbers[row - 1 + Number(header)]
      return column === undefined ? `${sheet.name} · row ${line}` : `${sheet.name}!${columnLetter(column)}${line}`
    }
    row -= count
  }
}
