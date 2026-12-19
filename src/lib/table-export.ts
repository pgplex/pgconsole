import type { DatabaseTarget } from './database-target'

export const exportStartupTimeoutMs = 5 * 60_000

export const tableFormats = {
  csv: { label: 'CSV', description: 'Comma-separated values with a header row.' },
  tsv: { label: 'TSV', description: 'Tab-separated values with a header row.' },
  json: { label: 'JSON', description: 'An array of objects, one per row.' },
  xlsx: { label: 'Excel', description: 'Excel workbook (.xlsx) with frozen column headers.' },
  sql: { label: 'SQL INSERT', description: 'For an existing PostgreSQL table. Keeps original IDs.' },
}

export type TableFormat = keyof typeof tableFormats
export interface TableTarget extends DatabaseTarget {
  schema: string
  table: string
}

export function tableFilename({ database, schema, table }: TableTarget, format: TableFormat) {
  const name = [database, schema, table].map(part =>
    Array.from(part).slice(0, 63).join('').replace(/[^\p{L}\p{N}_.-]/gu, '_').replace(/^\.+/, '_')
  ).join('.')
  return `${name}.${format}`
}

// Protect spreadsheet readers without mistaking signed numeric columns for formulas.
export function sanitizeCsvString(value: string): string {
  return /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value
}
