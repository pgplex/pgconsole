import { once } from 'node:events'
import { Code, ConnectError } from '@connectrpc/connect'
import express, { type Request, type Response } from 'express'
import { exportStartupTimeoutMs, sanitizeCsvString, tableFilename, tableFormats, type TableFormat, type TableTarget } from '../src/lib/table-export'
import { auditExport } from './lib/audit'
import { createExcelWriter, ExcelCellTooLong, validateExcelRows } from './lib/excel-export'
import { getRequestUser } from './lib/auth'
import { getExternalUrl } from './lib/config'
import { getConnectionDetails, withConnection, type Client } from './lib/db'
import { requirePermissions } from './lib/iam'
import { createInsertWriter, insertHeader, quoteIdentifier, type InsertColumn } from './lib/sql-insert-export'

const batchSize = 128
const mime: Record<TableFormat, string> = {
  csv: 'text/csv; charset=utf-8',
  tsv: 'text/tab-separated-values; charset=utf-8',
  json: 'application/json; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  sql: 'application/sql; charset=utf-8',
}
const numericTypes = new Set([20, 21, 23, 26, 700, 701, 1700]) // int8/2/4, oid, float4/8, numeric

function delimitedField(value: string, delimiter: string, type?: number) {
  const text = type && numericTypes.has(type) ? value : sanitizeCsvString(value)
  return !text || text.includes(delimiter) || /["\r\n]/.test(text)
    ? '"' + text.replaceAll('"', '""') + '"'
    : text
}

function sameOrigin(req: Request) {
  const site = req.get('Sec-Fetch-Site')
  if (site) return site === 'same-origin'
  const external = getExternalUrl()
  const origin = external ? new URL(external).origin : `${req.protocol}://${req.get('host')}`
  return req.get('origin') === origin
}

type ExportRequest = TableTarget & { format: TableFormat }

function validRequest(body: Record<string, unknown>): body is ExportRequest & Record<string, unknown> {
  return body && Object.keys(body).length === 5 &&
    ['connectionId', 'database', 'schema', 'table'].every(key => {
      const value = body[key]
      return typeof value === 'string' && value.length > 0 && !value.includes('\0')
    }) && typeof body.format === 'string' && Object.hasOwn(tableFormats, body.format)
}

function exportError(error: unknown): [number, string] {
  if (error instanceof ExcelCellTooLong) return [422, error.message]
  if (error instanceof ConnectError) {
    if (error.code === Code.PermissionDenied) return [403, 'You do not have permission to export this table.']
    if (error.code === Code.NotFound) return [404, 'The table or connection is unavailable.']
    if (error.code === Code.InvalidArgument) return [400, 'Invalid export target.']
  }
  // PostgreSQL error details can contain row values. Keep them out of responses and audit events.
  switch ((error as { code?: string })?.code) {
    case '42501': return [403, 'The database login cannot read this table.']
    case '42P01':
    case '42809':
    case '3F000': return [404, 'The table is unavailable.']
    // A 408 can make browsers replay a POST on a reused connection. The
    // request arrived in full and timed out waiting for the database.
    case '57014':
    case '55P03': return [504, 'The database timed out or cancelled the export.']
    default: return [500, 'Could not export the table. Check the connection and try again.']
  }
}

async function streamTable(
  sql: Client['sql'], target: ExportRequest, relation: string, select: string,
  res: Response, signal: AbortSignal, progress: { rows: number },
) {
  async function run<T>(query: Promise<T> & { cancel(): void }) {
    signal.throwIfAborted()
    const cancel = () => query.cancel()
    signal.addEventListener('abort', cancel)
    try {
      return await query
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }

  async function writeBatch(statement: string, count: number) {
    signal.throwIfAborted()
    if (!res.write(statement)) await once(res, 'drain', { signal })
    progress.rows += count
  }

  const { schema, table, format } = target
  const json = format === 'json'
  const delimiter = format === 'csv' ? ',' : '\t'
  const workbook = await sql.begin('read only', async tx => {
    // Hold the relation stable between checking its kind and opening the cursor.
    await run(tx.unsafe(`LOCK TABLE ONLY ${relation} IN ACCESS SHARE MODE`))
    const allowed = await run(tx.unsafe(`
      SELECT c.oid FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON c.relnamespace = n.oid
      WHERE n.nspname::text = $1 AND c.relname::text = $2
        AND c.relkind IN ('r', 'p')
    `, [schema, table]))
    if (!allowed.length) throw new ConnectError('Table unavailable', Code.NotFound)
    if (format === 'xlsx') await run(tx.unsafe("SET LOCAL DateStyle = 'ISO, YMD'"))
    let inserts
    if (format === 'sql') {
      // Keep user objects out of the search path so PostgreSQL qualifies
      // regclass and regtype values even when restoring into a different schema context.
      await run(tx.unsafe(`
        SET LOCAL search_path = pg_catalog;
        SET LOCAL DateStyle = 'ISO, YMD';
        SET LOCAL IntervalStyle = 'iso_8601';
        SET LOCAL TimeZone = 'UTC';
        SET LOCAL bytea_output = 'hex';
        SET LOCAL extra_float_digits = 3
      `))
      // Keep SELECT * for the same privilege checks as every other format.
      // The live attributes in physical order correspond to the cursor fields.
      const columns = await run(tx.unsafe<InsertColumn[]>(`
        SELECT attname AS name, atttypid AS type,
               attgenerated <> '' AS generated, attidentity = 'a' AS always
        FROM pg_catalog.pg_attribute
        WHERE attrelid = $1 AND attnum > 0 AND NOT attisdropped
        ORDER BY attnum
      `, [allowed[0].oid]))
      inserts = createInsertWriter(relation, columns, writeBatch)
    }
    await run(tx.unsafe(`DECLARE export_rows NO SCROLL CURSOR FOR ${select}`))

    // FETCH also returns column metadata on an empty table. Raw text avoids
    // JS number/date conversions and keeps SQL NULL separate from empty strings.
    let excel
    let first = true
    while (true) {
      const rows = await run(tx.unsafe(`FETCH FORWARD ${batchSize} FROM export_rows`).raw())
      signal.throwIfAborted()
      const { columns } = rows
      if (first) {
        if (format === 'xlsx') validateExcelRows(rows)
        res.attachment(tableFilename(target, format))
        res.type(mime[format])
        res.set('X-Accel-Buffering', 'no')
        // A short-lived, non-sensitive acknowledgement for native downloads.
        const id = res.req.query.downloadId
        if (typeof id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(id)) {
          res.cookie('pgconsole_export_' + id, '1', { maxAge: 60_000, sameSite: 'strict' })
        }
        if (format === 'xlsx') {
          excel = createExcelWriter(columns, res, signal)
        } else {
          const header = inserts ? insertHeader : json ? '['
            : columns.map(c => delimitedField(c.name, delimiter)).join(delimiter) + '\r\n'
          if (!res.write(header)) await once(res, 'drain', { signal })
        }
        first = false
      }
      for (const row of rows) {
        signal.throwIfAborted()
        if (excel) {
          await excel.add(row)
          progress.rows++
          continue
        }
        if (inserts) {
          await inserts.add(row)
          continue
        }
        const line = json
          ? (progress.rows ? ',' : '') + row[0].toString()
          : row.map((value, i) => value === null ? '' : delimitedField(value.toString(), delimiter, columns[i].type))
              .join(delimiter) + '\r\n'
        if (!res.write(line)) await once(res, 'drain', { signal })
        progress.rows++
      }
      if (rows.length < batchSize) break
    }
    await inserts?.flush()
    return excel
  })
  // Only finalize the ZIP archive once the cursor transaction has succeeded.
  await workbook?.finish()
}

export function createTableExportRouter({ startupMs = exportStartupTimeoutMs, totalMs = 60 * 60_000 } = {}) {
  const router = express.Router()
  router.post('/api/export/table', express.urlencoded({ extended: false, limit: '16kb' }),
    (req, res) => exportTable(req, res, startupMs, totalMs))
  return router
}

async function exportTable(req: Request, res: Response, startupMs: number, totalMs: number) {
  res.set('Cache-Control', 'no-store')
  res.set('X-Content-Type-Options', 'nosniff')
  res.type('text/plain')
  if (!sameOrigin(req)) return res.status(403).end('Open the export from pgconsole.')
  if (!req.is('application/x-www-form-urlencoded') || !validRequest(req.body)) {
    return res.status(400).end('Invalid table export request.')
  }
  const target: ExportRequest = req.body
  const { connectionId, schema, table, format } = target
  const controller = new AbortController()
  const { signal } = controller
  res.once('close', () => { if (!res.writableFinished) controller.abort(new Error('Export cancelled.')) })
  const user = await getRequestUser(req)
  if (res.destroyed) return
  if (!user) return res.status(401).end('Sign in to export this table.')

  const progress = { rows: 0 }
  const start = Date.now()
  const relation = quoteIdentifier(schema) + '.' + quoteIdentifier(table)
  const select = format === 'json'
    ? `SELECT pg_catalog.row_to_json(t.*) FROM ${relation} AS t`
    : `SELECT * FROM ${relation}`
  // Bound both the initial lock/first fetch and the full transaction. A client
  // that trickles reads can keep resetting a socket inactivity timeout.
  const expire = () => {
    if (signal.aborted || res.writableFinished) return
    const message = res.headersSent
      ? 'Export exceeded the time limit.'
      : 'The export timed out before the download started. Try again.'
    controller.abort(new Error(message))
    if (res.headersSent) res.destroy()
    else res.status(504).end(message)
  }
  const startupTimer = setTimeout(() => { if (!res.headersSent) expire() }, startupMs)
  const totalTimer = setTimeout(expire, totalMs)

  let database: string | undefined
  let error: string | undefined
  try {
    requirePermissions(user, connectionId, new Set(['read', 'export']), 'export table')
    const details = getConnectionDetails(target)
    database = details.database
    await withConnection(details, sql => {
      signal.throwIfAborted()
      return streamTable(sql, target, relation, select, res, signal, progress)
    }, user.email)
    signal.throwIfAborted()
    if (format === 'sql') res.end(`-- ${progress.rows} rows. End of export.\n`)
    else res.end(format === 'json' ? ']\n' : '')
    await once(res, 'finish', { signal })
  } catch (err) {
    if (signal.aborted) {
      error = signal.reason.message
    } else {
      const [status, message] = exportError(err)
      error = message
      if (res.headersSent) res.destroy()
      else if (!res.destroyed) res.status(status).end(error)
    }
  } finally {
    clearTimeout(startupTimer)
    clearTimeout(totalTimer)
    if (database) {
      auditExport(user.email, connectionId, database, select, progress.rows, format, {
        success: !error, duration_ms: Date.now() - start, error,
      })
    }
  }
}
