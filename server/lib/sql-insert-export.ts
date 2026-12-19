const maxRows = 100
const maxBytes = 256 * 1024
const exactNumbers = new Set([20, 21, 23, 26, 1700]) // int8/2/4, oid, numeric

export const insertHeader = `-- pgconsole export
-- Run against an existing table. Check sequences before adding rows with new IDs.
-- The editor runs statements separately. For atomic restore, use psql -X -v ON_ERROR_STOP=1 -1 -f FILE.

`

export interface InsertColumn {
  name: string
  type: number
  generated: boolean
  always: boolean
}

// Quote one identifier at a time. The driver's identifier helper splits on dots.
export function quoteIdentifier(name: string) {
  return '"' + name.replaceAll('"', '""') + '"'
}

// The cursor returns PostgreSQL text, including the input representation for
// arrays, bytea and JSON. Let the destination column supply the type. Never
// parse numeric values as JS numbers or interpret a text cell as SQL.
function literal(raw: Buffer | null, type: number): string {
  if (raw === null) return 'NULL'
  const value = raw.toString()
  if (exactNumbers.has(type) && /^-?\d+(?:\.\d+)?$/.test(value)) return value
  const quoted = value.replaceAll("'", "''")
  // Explicit escape strings work independently of standard_conforming_strings
  // and protect line endings from normalization by the editor and psql.
  if (/[\\\r\n\t]/.test(quoted)) {
    const escaped = quoted.replaceAll('\\', '\\\\').replaceAll('\r', '\\r').replaceAll('\n', '\\n').replaceAll('\t', '\\t')
    return "E'" + escaped + "'"
  }
  return "'" + quoted + "'"
}

export function createInsertWriter(
  relation: string, columns: InsertColumn[], write: (statement: string, rows: number) => Promise<void>,
) {
  const writable = columns.map((column, index) => ({ ...column, index })).filter(c => !c.generated)
  const names = writable.map(c => quoteIdentifier(c.name)).join(', ')
  const override = writable.some(c => c.always) ? ' OVERRIDING SYSTEM VALUE' : ''
  const prefix = `INSERT INTO ${relation} (${names})${override}\nVALUES\n`
  const suffix = ';\n\n'
  const fixedBytes = Buffer.byteLength(prefix + suffix)
  const tuples: string[] = []
  let bytes = fixedBytes

  async function flush() {
    if (!tuples.length) return
    await write(prefix + tuples.join(',\n') + suffix, tuples.length)
    tuples.length = 0
    bytes = fixedBytes
  }

  async function add(row: (Buffer | null)[]) {
    if (!writable.length) return write(`INSERT INTO ${relation} DEFAULT VALUES;\n`, 1)
    const tuple = '  (' + writable.map(c => literal(row[c.index], c.type)).join(', ') + ')'
    const size = Buffer.byteLength(tuple)
    if (tuples.length && bytes + 2 + size > maxBytes) await flush()
    bytes += (tuples.length ? 2 : 0) + size
    tuples.push(tuple)
    // An oversized row is valid on its own. Don't buffer the next row with it.
    if (tuples.length === maxRows || bytes >= maxBytes) await flush()
  }

  return { add, flush }
}
