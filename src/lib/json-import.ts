import { csvField, maxCsvBytes, type CsvPreview, type Mapping } from './csv-import'
import { JsonImportError, visitJson, type JsonKind, type JsonRecord } from './json-records'

interface KeyStats {
  present: number
  nulls: number
  firstMissing?: number
  firstNull?: number
  nested?: number
  invalidString?: number
}

export interface JsonData {
  kind: JsonKind
  preview: CsvPreview
  keys: string[]
  stats: KeyStats[]
  sample: JsonRecord[]
  source: string
  lines?: Uint32Array
}

export interface JsonField {
  column: string
  key: string
  json: boolean
}

type Column = { name: string; type: string; domainBaseType?: string; nullable: boolean }

export function jsonValue(raw?: string, json = false): string | null {
  if (raw === undefined || raw === 'null') return null
  return !json && raw.startsWith('"') ? JSON.parse(raw) : raw
}

// Format the validated sample without converting numeric tokens to JS numbers.
// Keep large values and extreme indentation out of the editor.
function formatSample(raw: string) {
  const limit = 50_000
  if (raw.length > limit) return raw.slice(0, limit) + '\n… Preview truncated'
  const tokens = raw.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) ?? []
  let depth = 0
  let output = ''
  const newline = () => '\n' + '  '.repeat(depth)
  for (const [i, t] of tokens.entries()) {
    if (t === ']' || t === '}') {
      depth--
      if (tokens[i - 1] !== '[' && tokens[i - 1] !== '{') output += newline()
    }
    if (t === '{' && tokens[i - 1] === '}') output += '\n'
    output += t
    if (t === '[' || t === '{') {
      depth++
      if (tokens[i + 1] !== ']' && tokens[i + 1] !== '}') output += newline()
    }
    if (t === ',') output += newline()
    if (t === ':') output += ' '
    if (output.length > limit) return output.slice(0, limit) + '\n… Preview truncated'
  }
  return output
}

export function readJson(text: string, lines: boolean): JsonData {
  const indexes: Mapping = new Map()
  const stats: KeyStats[] = []
  const sample: JsonRecord[] = []
  const originals: string[] = []
  // Arrays use their one-based record index. Only JSON Lines needs a line map.
  const numbers: number[] = []
  let count = 0
  const trackLines = lines || !text.trimStart().startsWith('[')
  const kind = visitJson(text, lines, (record, line, raw) => {
    const row = ++count
    if (trackLines) numbers.push(line)
    if (row <= 5) {
      sample.push(record)
      originals.push(raw)
    }
    for (const [key, token] of record) {
      let index = indexes.get(key)
      if (index === undefined) {
        index = indexes.size
        if (index >= 1600) throw new JsonImportError('The file has more than 1,600 top-level keys.')
        indexes.set(key, index)
        stats.push({ present: 0, nulls: 0 })
      }
      const info = stats[index]
      // A gap between occurrences is the first absent row. Avoid expanding
      // every sparse object to the full set of keys just to count omissions.
      if (info.present < row - 1) info.firstMissing ??= info.present + 1
      info.present++
      if (token === 'null') {
        info.nulls++
        info.firstNull ??= row
      } else if (token[0] === '[' || token[0] === '{') info.nested ??= row
      else if (token[0] === '"' && /[\0\uD800-\uDFFF]/u.test(JSON.parse(token))) info.invalidString ??= row
    }
  })
  if (!indexes.size) throw new JsonImportError('No keys found. Include at least one object with keys.')
  for (const info of stats) {
    if (info.present < count) info.firstMissing ??= info.present + 1
  }
  const keys = [...indexes.keys()]
  const rows = sample.map(record => keys.map(key => jsonValue(record.get(key))))
  const source = kind === 'JSON array' ? '[' + originals.join(',') + ']' : originals.join('\n')
  return {
    kind, keys, stats, sample, source: formatSample(source), lines: kind === 'JSON Lines' ? Uint32Array.from(numbers) : undefined,
    preview: { names: keys.map(k => k || '""'), matches: indexes, rows, count },
  }
}

export function jsonAddress(data: JsonData, row: number, key?: string) {
  if (!row || row > data.preview.count) return
  const position = data.lines ? 'Line ' + data.lines[row - 1] : 'Row ' + row
  return key === undefined ? position : position + ' · ' + JSON.stringify(key)
}

export function mapJson(data: JsonData, columns: Column[], mapping: Mapping) {
  const fields: JsonField[] = []
  const counts: { column: string; missing: number; nulls: number }[] = []
  let issue: { source: number; message: string; help: string } | undefined
  for (const { name, type, domainBaseType, nullable } of columns) {
    const source = mapping.get(name)
    if (source === undefined) continue
    const key = data.keys[source]
    const info = data.stats[source]
    const base = domainBaseType || type
    const json = base === 'json' || base === 'jsonb'
    fields.push({ column: name, key, json })
    const missing = data.preview.count - info.present
    const nullRow = Math.min(info.firstMissing ?? Infinity, info.firstNull ?? Infinity)
    if (!nullable && nullRow < Infinity) {
      const reason = nullRow === info.firstMissing ? ' is missing' : ' is null'
      issue ??= { source, message: jsonAddress(data, nullRow, key) + reason,
        help: name + ' cannot be NULL. Change the mapping or correct the file.' }
    } else if (!json && info.nested && !['text', 'varchar', 'bpchar'].includes(base)) {
      issue ??= { source, message: jsonAddress(data, info.nested, key) + ' contains nested JSON',
        help: 'Map objects and arrays to a json, jsonb or text column.' }
    } else if (!json && info.invalidString) {
      issue ??= { source, message: jsonAddress(data, info.invalidString, key) + ' contains a zero byte or invalid Unicode',
        help: 'Correct the value or leave this key unmapped.' }
    } else if (missing || info.nulls) counts.push({ column: name, missing, nulls: info.nulls })
  }
  return { fields, counts, issue }
}

export type JsonMapping = ReturnType<typeof mapJson>

// Serialize only the selected keys, in destination order. The CSV RPC accepts
// PostgreSQL input text, so JSON columns retain quotes around JSON strings.
export function jsonCsv(text: string, lines: boolean, fields: JsonField[]): string {
  const chunks: string[] = []
  let chunk = ''
  let bytes = 0
  const encoder = new TextEncoder()
  function flush() {
    bytes += encoder.encode(chunk).length
    if (bytes > maxCsvBytes) throw new JsonImportError('Mapped data exceeds 10 MiB. Map fewer keys or split the file.')
    chunks.push(chunk)
    chunk = ''
  }
  visitJson(text, lines, record => {
    chunk += fields.map(f => csvField(jsonValue(record.get(f.key), f.json))).join(',') + '\n'
    if (chunk.length >= 65536) flush()
  })
  flush()
  return chunks.join('')
}
