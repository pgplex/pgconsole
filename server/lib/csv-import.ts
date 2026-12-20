import postgres from 'postgres'
import type { ImportCsvRequest } from '../../src/gen/query_pb'
import { CsvError, csvRecords, delimiters, maxCsvBytes, type CsvRow } from '../../src/lib/csv-import'
import { auditSQL } from './audit'
import { withConnection, type ConnectionDetails } from './db'
import { quoteIdentifier } from './sql-insert-export'

export function validImport(req: ImportCsvRequest) {
  const identifiers = [req.schema, req.table, ...req.mapping.map(m => m.column)]
  return !!req.database && !!req.queryId && !!req.connectionId && req.rowCount > 0 &&
    req.mapping.length > 0 && req.mapping.length <= 1600 &&
    identifiers.every(name => name && !name.includes('\0') && Buffer.byteLength(name) <= 63) &&
    new Set(req.mapping.map(m => m.column)).size === req.mapping.length &&
    new Set(req.mapping.map(m => m.source)).size === req.mapping.length &&
    delimiters.has(req.delimiter) && Buffer.byteLength(req.csv) <= maxCsvBytes
}

// Never expose PostgreSQL detail, context or message text. They can contain
// CSV values, other rows (e.g. a conflicting key), or trigger output.
function failure(err: unknown, req: ImportCsvRequest, row: number) {
  if (err instanceof CsvError) return { error: err.message, failedRow: 0 }
  const pg = err as { code?: string; column_name?: string; where?: string }
  const param = pg.where?.match(/portal parameter \$(\d+)/)
  const field = param ? req.mapping[Number(param[1]) - 1]
    : req.mapping.find(m => m.column === pg.column_name)
  const location = [row && `Data row ${row}`, field?.column].filter(Boolean).join(' · ')
  const reasons: Record<string, string> = {
    '23505': 'A duplicate key violates a unique constraint.',
    '23502': 'A required value is missing.',
    '23503': 'A referenced row does not exist.',
    '23514': 'A check constraint failed.',
    '42501': 'The database login or row policy does not allow this insert.',
    '42P01': 'The destination table is unavailable.',
    '3F000': 'The destination schema is unavailable.',
    '55P03': 'Timed out waiting for the table lock.',
    '57014': 'PostgreSQL cancelled the statement.',
    '22001': 'The value is too long for the column.',
    '22003': 'The number is out of range.',
  }
  const reason = reasons[pg.code ?? ''] ?? (pg.code?.startsWith('22')
    ? 'The value is invalid for this column type.'
    : 'Could not import the data. Check the destination and column mapping.')
  return { error: location ? `${location}. ${reason}` : reason, failedRow: row, failedSource: field?.source }
}

export async function importCsv(req: ImportCsvRequest, details: ConnectionDetails, actor: string, signal: AbortSignal) {
  const started = Date.now()
  const relation = quoteIdentifier(req.schema) + '.' + quoteIdentifier(req.table)
  const columns = req.mapping.map(m => quoteIdentifier(m.column)).join(', ')
  const params = req.mapping.map((_, i) => '$' + (i + 1)).join(', ')
  const statement = `INSERT INTO ${relation} (${columns}) VALUES (${params})`
  let inserted = 0
  let writing = false
  let committing = false
  let failureInfo: { error: string; failedRow: number; failedSource?: number } = { error: '', failedRow: 0 }
  let cancelled = false
  let uncertain = false
  try {
    await withConnection(details, async sql => {
      signal.throwIfAborted()
      await sql.begin(async tx => {
        // A pipeline uses a single connection. Cancel the first outstanding
        // statement, then throw from the transaction to roll back the rest.
        const pending = new Set<{ cancel?(): void }>()
        const cancel = () => pending.values().next().value?.cancel?.()
        async function run<T>(query: Promise<T> & { cancel?(): void }) {
          signal.throwIfAborted()
          pending.add(query)
          try {
            return await query
          } finally {
            pending.delete(query)
          }
        }
        signal.addEventListener('abort', cancel)
        try {
          // Parsing an INSERT acquires the target's RowExclusiveLock until
          // transaction end. Describe only, so no defaults or triggers run and
          // column-level writers don't need a table-level LOCK privilege.
          await run(tx.unsafe(`INSERT INTO ${relation} DEFAULT VALUES`).describe())
          const writable = await run(tx.unsafe(`
            SELECT a.attname AS name, a.attnotnull AND NOT a.atthasdef AND t.typdefaultbin IS NULL AS required
            FROM pg_catalog.pg_class c
            JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
            JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
            JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
            WHERE n.nspname::text = $1 AND c.relname::text = $2 AND c.relkind IN ('r', 'p')
              AND a.attnum > 0 AND NOT a.attisdropped AND a.attidentity = '' AND a.attgenerated = ''
          `, [req.schema, req.table]))
          if (req.mapping.some(m => !writable.some(c => c.name === m.column)) ||
              writable.some(c => c.required && !req.mapping.some(m => m.column === c.name))) {
            throw new CsvError('The mapping does not match the writable columns. Reopen the table and check its schema.')
          }

          // This connection belongs only to this import. Send PostgreSQL text
          // verbatim, bypassing the driver's JSON, array and date encoders.
          sql.options.serializers = {}
          writing = true
          const records = csvRecords(req.csv, req.delimiter)
          if (req.header) records.next()
          async function insert(row: CsvRow) {
            const values = req.mapping.map(m => row[m.source])
            const result = await run(tx.unsafe(statement, values, { prepare: true }))
            if (result.count !== 1) throw new CsvError('A trigger or rule skipped a row. The import was rolled back.')
            inserted++
          }

          // One prepared INSERT per row preserves database policies and the
          // failing row number. Pipeline bounded groups to reduce round trips.
          let group: CsvRow[] = []
          for (const row of records) {
            if (!inserted && !group.length && req.mapping.some(m => m.source >= row.length)) {
              throw new CsvError('A mapped CSV column is missing.')
            }
            group.push(row)
            if (!inserted || group.length === 32) {
              await Promise.all(group.map(insert))
              group = []
            }
          }
          await Promise.all(group.map(insert))
          if (inserted !== req.rowCount) throw new CsvError('The row count differs from the preview. Check the file.')
          signal.throwIfAborted()
          committing = true
        } finally {
          signal.removeEventListener('abort', cancel)
        }
      })
    }, actor)
  } catch (err) {
    // A lost acknowledgement during COMMIT must never invite a blind retry.
    const rejected = err instanceof postgres.PostgresError && err.severity === 'ERROR' &&
      !err.code.startsWith('08') && err.code !== '40003'
    uncertain = committing && !rejected
    cancelled = signal.aborted && !committing
    failureInfo = uncertain ? { error: 'Could not confirm the import. Check the table before retrying.', failedRow: 0 }
      : cancelled ? { error: 'Import cancelled.', failedRow: 0 }
      : failure(err, req, writing && !committing ? inserted + 1 : 0)
  }
  const { error } = failureInfo
  const rowCount = error ? 0 : inserted
  auditSQL(actor, req.connectionId, details.database, statement, !error, Date.now() - started, uncertain ? undefined : rowCount, error || undefined)
  return { rowCount, ...failureInfo, cancelled, uncertain }
}
