export const maxCsvBytes = 10 * 1024 * 1024
export const delimiters = new Map([[',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']])
export type CsvRow = (string | null)[]
export type Mapping = Map<string, number>

export function csvField(value: string | null) {
  if (value === null) return ''
  return !value || /[",\n\r]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
}

export class CsvError extends Error {}

// Count separators outside quotes in the first logical record. Always allow
// an explicit override, including for single-column files.
export function detectDelimiter(text: string) {
  const counts = new Map([...delimiters.keys()].map(d => [d, 0]))
  let quoted = false
  for (const char of text) {
    if (char === '"') quoted = !quoted
    if (quoted) continue
    if (char === '\n' || char === '\r') break
    if (counts.has(char)) counts.set(char, counts.get(char)! + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0]
}

// Share exactly the same parser between preview and import. Ordinary CSV
// parsers discard the distinction between SQL NULL and a quoted empty string.
export function* csvRecords(text: string, delimiter: string): Generator<CsvRow> {
  if (!delimiters.has(delimiter)) throw new CsvError('Choose a supported delimiter.')
  if (text.includes('\0')) throw new CsvError('The file contains a zero byte. Check the UTF-8 encoding.')
  let pos = 0
  let record = 0
  let width = 0
  while (pos < text.length) {
    record++
    const row: CsvRow = []
    while (true) {
      if (row.length === 1600) throw new CsvError('The CSV has more than 1,600 columns. Check the delimiter.')
      if (text[pos] === '"') {
        const start = ++pos
        while (true) {
          pos = text.indexOf('"', pos)
          if (pos < 0) throw new CsvError(`Unclosed quote in record ${record}.`)
          if (text[++pos] !== '"') break
          pos++
        }
        row.push(text.slice(start, pos - 1).replaceAll('""', '"'))
      } else {
        const start = pos
        while (pos < text.length && text[pos] !== delimiter && text[pos] !== '\r' && text[pos] !== '\n') {
          if (text[pos] === '"') throw new CsvError(`Unexpected quote in record ${record}. Check the delimiter.`)
          pos++
        }
        row.push(pos === start ? null : text.slice(start, pos))
      }
      if (text[pos] !== delimiter) break
      pos++
    }
    if (pos < text.length && text[pos] !== '\r' && text[pos] !== '\n') {
      throw new CsvError(`Unexpected text after a closing quote in record ${record}. Check the delimiter.`)
    }
    if (text[pos] === '\r') pos++
    if (text[pos] === '\n') pos++
    width ||= row.length
    if (row.length !== width) {
      throw new CsvError(`Record ${record} has ${row.length} fields. Expected ${width}. Check the delimiter or file.`)
    }
    yield row
  }
}

export interface CsvPreview {
  names: string[]
  matches: Mapping
  rows: CsvRow[]
  count: number
}

export function previewCsv(text: string, delimiter: string, header: boolean): CsvPreview {
  const rows: CsvRow[] = []
  let first: CsvRow | undefined
  let count = 0
  for (const row of csvRecords(text, delimiter)) {
    if (!first) {
      first = row
      if (header) continue
    }
    if (count++ < 5) rows.push(row)
  }
  if (!first || !count) throw new CsvError('No data rows. Check the header setting or choose a different file.')
  return { ...columnNames(first, header), rows, count }
}

export function columnNames(first: CsvRow, header: boolean, label = (i: number) => String(i + 1)) {
  const matches: Mapping = new Map()
  const duplicates = new Set<string>()
  if (header) first.forEach((name, i) => {
    if (!name) return
    if (matches.has(name)) duplicates.add(name)
    matches.set(name, i)
  })
  for (const name of duplicates) matches.delete(name)
  const names = first.map((name, i) => {
    if (!header || !name) return `Column ${label(i)}`
    return duplicates.has(name) ? `${name} [${label(i)}]` : name
  })
  return { names, matches }
}

export function rowCount(n: number) {
  return n.toLocaleString() + (n === 1 ? ' row' : ' rows')
}
