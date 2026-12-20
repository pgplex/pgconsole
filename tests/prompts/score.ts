import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { PGlite } from '@electric-sql/pglite'
import { parseSql } from '../../src/lib/sql/core'
import { cases, type Task } from './cases'

type Result = { model: string; id: string; name: string; version: number; ms: number; response: string }

const base = `
  CREATE TABLE customers(id integer PRIMARY KEY, "fullName" text NOT NULL, region text);
  CREATE TABLE orders(id integer PRIMARY KEY, customer_id integer REFERENCES customers,
    amount integer, status text NOT NULL, placed date NOT NULL);
  CREATE INDEX orders_placed ON orders(placed);
  CREATE TABLE items(id integer PRIMARY KEY, order_id integer NOT NULL REFERENCES orders);
  INSERT INTO customers VALUES (1,'Lin','West'),(2,'Jo','West'),(3,'Jo',NULL),(4,'Ana','East');
  INSERT INTO orders VALUES (11,1,10,'paid','2024-02-29'),(12,1,10,'paid','2024-02-29'),
    (13,2,0,'draft','2024-03-01'),(14,3,-2,'paid','2024-01-31'),(15,1,8,'draft','2024-02-01');
  INSERT INTO items VALUES (1,11),(2,11),(3,12),(4,13);`
const edge = `
  INSERT INTO orders VALUES (16,NULL,20,'paid','2024-02-02'),(17,2,NULL,'paid','2024-02-01'),
    (18,3,12,'paid','2024-03-04'),(19,2,15,'paid','2024-03-04'),(20,1,3,'refunded','2024-01-02');
  INSERT INTO items VALUES (5,18),(6,18),(7,18);`

async function execute(db: PGlite, sql: string, strictTypes: boolean) {
  const { statements, raw } = await parseSql(sql)
  if (statements.length !== 1 || statements[0].kind !== 'select') throw new Error('expected one SELECT')
  // The editor IR omits the outer ORDER BY of UNION and EXCEPT.
  const stmt = raw.stmts[0].stmt as { SelectStmt: { sortClause?: unknown[] } }
  if (!stmt.SelectStmt.sortClause?.length) throw new Error('expected deterministic ordering')
  const { rows, fields } = await db.query(sql, [], { rowMode: 'array' })
  return { rows, columns: strictTypes ? fields : fields.map(f => f.name) }
}

async function checkSQL(task: Task, text: string, databases: PGlite[]) {
  // Mirror the service's SQL fence cleanup. Only the SELECT tasks reach this function.
  const sql = text.replace(/^```(?:sql)?\s*/i, '').replace(/\s*```$/, '').trim()
  for (const db of databases) {
    const strict = task.id === 'rewrite-sql' || task.name === 'gaps'
    const expected = await execute(db, task.expected!, strict)
    try {
      const actual = await execute(db, sql, strict)
      if (!isDeepStrictEqual(actual, expected)) return 'different result'
    } catch {
      return 'invalid or unordered SQL'
    }
  }
  if (task.target && !task.target.test(sql)) return 'missed rewrite target'
  return 'pass'
}

function riskFormat(task: Task, text: string) {
  if (text.split('\n')[0].trim() !== task.level) return 'unexpected risk level or first line'
  if (!/^###\s+\[(HIGH|MODERATE|LOW)\]\s+.+/m.test(text)) return 'missing finding heading'
  return 'format OK'
}

const paths = process.argv.slice(2)
const results: Result[] = (paths.length ? paths : ['prompt-results.local']).flatMap(path =>
  readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line)))
if (new Set(results.map(r => r.model)).size !== 1) throw new Error('Score one model at a time')
const tasks = (await cases()).filter(task => results.some(r => r.id === task.id && r.name === task.name))
if (results.length !== tasks.length * 4) throw new Error('Expected four responses per task')
console.log(results[0].model, tasks.length, 'tasks')
const databases = [new PGlite(), new PGlite()]
try {
  for (const [index, db] of databases.entries()) {
    await db.exec(base + (index ? edge : ''))
    await db.exec('SET default_transaction_read_only = on; SET statement_timeout = 2000;')
  }
  const summary = []
  for (const id of new Set(tasks.map(task => task.id))) {
    const subset = tasks.filter(t => t.id === id)
    const totals = [1, 2, 3, 4].map(version => ({ id, version, matchedResults: 0, passed: 0, total: subset.length }))
    for (const task of subset) {
      if (task.rubric) console.log('\n', id, task.name, task.input, task.level ?? '', task.rubric)
      for (const stats of totals) {
        const matches = results.filter(r => r.id === id && r.name === task.name && r.version === stats.version)
        if (matches.length !== 1) throw new Error(`Expected one response for ${id} ${task.name} v${stats.version}`)
        const text = matches[0].response.trim()
        if (task.rubric) {
          console.log('\n', 'v' + stats.version, task.level ? riskFormat(task, text) : '', '\n', text)
          continue
        }
        const verdict = await checkSQL(task, text, databases)
        if (verdict === 'pass' || verdict === 'missed rewrite target') stats.matchedResults++
        if (verdict === 'pass') stats.passed++
        else console.log(id, stats.version, task.name, verdict)
      }
    }
    if (!subset[0].rubric) summary.push(...totals)
  }
  console.table(summary)
} finally {
  for (const db of databases) await db.close()
}
