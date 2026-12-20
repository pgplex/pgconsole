import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { setTimeout as delay } from 'node:timers/promises'
import type { PromiseClient } from '@connectrpc/connect'
import postgres from 'postgres'
import type { QueryService } from '../../src/gen/query_connect'
import type { PartialMessage } from '@bufbuild/protobuf'
import type { ImportCsvRequest } from '../../src/gen/query_pb'
import { listAuditEvents } from '../../server/lib/audit'
import { createToken } from '../../server/lib/auth'
import { loadConfigFromString } from '../../server/lib/config'
import { createExcelWriter } from '../../server/lib/excel-export'
import { selectedCsv, selectSheets, sourceAddress } from '../../src/lib/excel-import'
import { jsonAddress, jsonCsv, mapJson, readJson } from '../../src/lib/json-import'
import { readWorkbook } from '../../src/lib/read-workbook'

export async function checkCsvImports(
  query: PromiseClient<typeof QueryService>, dir: string, sql: (input: string) => void, config: (id: string, names: string[]) => string,
) {
  sql(String.raw`\c b
    CREATE DOMAIN note_default AS text DEFAULT 'hidden';
    CREATE TABLE contacts (
      email text NOT NULL UNIQUE DEFERRABLE INITIALLY DEFERRED,
      private_note note_default NOT NULL
    );
    CREATE FUNCTION uncertain_commit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'unknown outcome' USING ERRCODE = '40003';
    END $$;
    CREATE CONSTRAINT TRIGGER report_uncertain AFTER INSERT ON contacts
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.email = 'unknown@example.com')
      EXECUTE FUNCTION uncertain_commit();
    GRANT INSERT (email) ON contacts TO app;
    CREATE DOMAIN payload AS jsonb;
    CREATE DOMAIN payload_alias AS payload;
    CREATE TABLE "csv.orders" (
      id bigint GENERATED ALWAYS AS IDENTITY, "Order" bigint UNIQUE NOT NULL,
      amount numeric NOT NULL, note text, state text NOT NULL DEFAULT 'paid',
      tax numeric GENERATED ALWAYS AS (amount * 0.1) STORED, meta jsonb, tags text[], flag boolean,
      body payload_alias, summary note_default
    );
    ALTER TABLE "csv.orders" ENABLE ROW LEVEL SECURITY;
    CREATE POLICY positive ON "csv.orders" FOR INSERT TO app WITH CHECK (amount > 0);
    CREATE VIEW csv_view AS SELECT * FROM "csv.orders";
    GRANT INSERT ON "csv.orders", csv_view TO app;
  `)
  const target = { connectionId: 'pair', database: 'b', schema: 'public', table: 'csv.orders' }
  const { columns } = await query.getColumns(target)
  assert.equal(columns.find(c => c.name === 'Order')?.displayType, 'bigint')
  const body = columns.find(c => c.name === 'body')
  assert.equal(body?.type, 'payload_alias')
  assert.equal(body?.domainBaseType, 'jsonb')
  assert.deepEqual(columns.filter(c => c.automatic).map(c => c.name), ['id', 'tax'])
  const mapping = [{ column: 'Order', source: 1 }, { column: 'amount', source: 0 }]
  const defaults = { ...target, queryId: 'import', mapping, delimiter: ',', csv: '9,7', rowCount: 1 }
  async function run(fields: PartialMessage<ImportCsvRequest> = {}, token?: string) {
    const headers: HeadersInit = token ? { cookie: 'pgconsole_token=' + token } : {}
    const stream = query.importCsv({ ...defaults, ...fields }, { headers })
    const results = []
    for await (const result of stream) results.push(result)
    assert.equal(results.length, 2)
    assert(results[0].started)
    return results[1]
  }
  const db = postgres({ host: dir, database: 'b', username: 'postgres', max: 1 })
  const audit = () => listAuditEvents('pair', 1)[0]
  try {
    const contacts = { table: 'contacts', csv: 'test@example.com', mapping: [{ column: 'email', source: 0 }] }
    const info = await query.getColumns({ ...target, table: 'contacts' })
    assert.match(info.columns.find(c => c.name === 'private_note')!.defaultValue, /hidden/)
    assert.equal((await run(contacts)).error, '')
    const duplicate = await run(contacts)
    assert.match(duplicate.error, /duplicate/)
    assert.equal(duplicate.uncertain, false)
    const uncertain = await run({ ...contacts, csv: 'unknown@example.com' })
    assert.equal(uncertain.uncertain, true)
    assert.match(uncertain.error, /Check the table/)
    assert(!('row_count' in audit()))
    const denied = await run({
      ...contacts, csv: 'other@example.com,private',
      mapping: [...contacts.mapping, { column: 'private_note', source: 1 }],
    })
    assert.match(denied.error, /does not allow/)
    assert.deepEqual([...(await db`SELECT * FROM contacts`)], [{ email: 'test@example.com', private_note: 'hidden' }])

    const imported = await run({
      header: true, rowCount: 3,
      csv: 'amount,id,note,meta,tags,flag\r\n9007199254740993.123,1,"private,\n雪","{""v"":1}","{a,b}",true\r\n2,2,,null,{},false\r\n3,3,"",,,',
      mapping: [...mapping, ...['note', 'meta', 'tags', 'flag'].map((column, i) => ({ column, source: i + 2 }))],
    })
    assert.equal(imported.error, '')
    assert.equal(imported.rowCount, 3)
    const rows = await db`SELECT * FROM "csv.orders" ORDER BY id`
    assert.equal(rows[0].amount, '9007199254740993.123')
    assert.equal(rows[0].state, 'paid')
    assert.equal(rows[0].tax, '900719925474099.3123')
    assert.deepEqual(rows[0].meta, { v: 1 })
    assert.deepEqual(rows[0].tags, ['a', 'b'])
    assert.equal(rows[0].flag, true)
    assert.deepEqual(rows.map(r => r.note), ['private,\n雪', null, ''])
    assert(!JSON.stringify(audit()).includes('private'))
    assert.equal(audit().action, 'sql.execute')

    // Import a split workbook through the same RPC as the browser. A failure
    // on the second sheet must identify the original cell and undo both sheets.
    const output = new PassThrough()
    const chunks: Buffer[] = []
    output.on('data', part => chunks.push(part))
    const writer = createExcelWriter([{ name: 'amount', type: 25 }, { name: 'Order', type: 25 }], output, new AbortController().signal, 1)
    await writer.add([Buffer.from('1'), Buffer.from('101')])
    await writer.add([Buffer.from('bad-secret'), Buffer.from('102')])
    await writer.finish()
    output.end()
    const book = await readWorkbook(new Uint8Array(Buffer.concat(chunks)))
    const both = selectSheets(book, 0, true, true)
    const failedSheet = await run({ csv: selectedCsv(both), rowCount: both.count })
    assert.equal(failedSheet.rowCount, 0)
    assert.equal(sourceAddress(both, failedSheet.failedRow, failedSheet.failedSource), 'Data 2!A2')
    assert.equal((await db`SELECT * FROM "csv.orders" WHERE "Order" = 101`).length, 0)
    assert(!JSON.stringify(audit()).includes('bad-secret'))

    const prefix = Array.from({ length: 40 }, (_, i) => '1,' + (100 + i)).join('\n') + '\n'
    for (const [last, reason] of [
      ['bad-secret,4', /amount.*invalid/], ['2,2', /duplicate/], ['-1,5', /policy/], ['1,', /Order.*required/],
    ] as const) {
      const failed = await run({ csv: prefix + last + '\n1,200', rowCount: 42 })
      assert.equal(failed.rowCount, 0)
      assert.equal(failed.failedRow, 41)
      if (last.startsWith('bad')) assert.equal(failed.failedSource, 0)
      assert.match(failed.error, /Data row 41/)
      assert.match(failed.error, reason)
      assert(!JSON.stringify(audit()).includes('bad-secret'))
    }
    for (const column of ['id', 'tax', 'x"; DROP TABLE orders; --']) {
      assert.match((await run({ mapping: [...mapping, { column, source: 2 }] })).error, /mapping/)
    }
    assert((await run({ table: 'csv_view' })).error)
    assert((await run({ mapping: [{ column: 'Order', source: 0 }] })).error)
    assert((await run({ mapping: [mapping[0], { column: 'amount', source: 2 }] })).error)
    await assert.rejects(run({ csv: 'a'.repeat(10 * 1024 * 1024 + 1) }), /Invalid CSV/)
    assert((await run({ csv: '9,10\n11', rowCount: 2 })).error)
    assert((await run({ rowCount: 2 })).error)
    await assert.rejects(run({ database: 'hidden' }), /not allowed/)
    await assert.rejects(run({ mapping: [...mapping, mapping[0]] }), /Invalid CSV/)
    assert.equal((await db`SELECT * FROM "csv.orders"`).length, 3)

    // Convert the same keys as the wizard, including a renamed key and a skipped field.
    const batch = '{"number":501,"amount":9007199254740993.123,"meta":{"tags":[1,2]},"skip":"private","body":"42","summary":[1,2]}\n\n' +
      '{"number":502,"amount":"bad-secret","meta":"hello","body":{"ok":true}}'
    const json = readJson(batch, true)
    const keys = new Map(json.preview.matches)
    keys.set('Order', keys.get('number')!)
    const { fields, issue } = mapJson(json, columns, keys)
    assert.equal(issue, undefined)
    const jsonMapping = fields.map(({ column }, source) => ({ column, source }))
    const fromJson = (text: string) => run({ csv: jsonCsv(text, true, fields), mapping: jsonMapping, rowCount: 2 })
    const rejected = await fromJson(batch)
    assert.equal(rejected.rowCount, 0)
    assert.equal(jsonAddress(json, rejected.failedRow, fields[rejected.failedSource!].key), 'Line 3 · "amount"')
    assert.equal((await db`SELECT * FROM "csv.orders" WHERE "Order" = 501`).length, 0)
    assert(!JSON.stringify(audit()).includes('bad-secret'))
    assert.equal((await fromJson(batch.replace('"bad-secret"', '20'))).rowCount, 2)
    const saved = await db`SELECT amount, state, meta, body::text AS body, summary FROM "csv.orders" WHERE "Order" IN (501, 502) ORDER BY "Order"`
    assert.equal(saved[0].amount, '9007199254740993.123')
    assert.equal(saved[0].state, 'paid')
    assert.deepEqual(saved[0].meta, { tags: [1, 2] })
    assert.equal(saved[1].meta, 'hello')
    assert.equal(saved[0].body, '"42"')
    assert.equal(saved[0].summary, '[1,2]')
    assert.deepEqual(JSON.parse(saved[1].body), { ok: true })

    // Wait for a lock on the second INSERT, cancel through the user's RPC,
    // and verify that the first INSERT rolls back too.
    await db.begin(async tx => {
      await tx.unsafe('INSERT INTO "csv.orders" ("Order", amount) VALUES (11, 1)')
      const task = run({ csv: '1,10\n2,11', rowCount: 2 })
      const deadline = Date.now() + 5000
      while (!(await tx.unsafe("SELECT 1 FROM pg_locks WHERE NOT granted AND locktype='transactionid'")).length) {
        assert(Date.now() < deadline, 'Import did not reach the conflicting key')
        await delay(20)
      }
      assert((await query.cancelQuery(defaults)).cancelled)
      assert((await task).cancelled)
    })
    assert.equal((await db`SELECT * FROM "csv.orders" WHERE "Order" = 10`).length, 0)
    await loadConfigFromString(config('pair', ['a', 'b']) + `
      [auth]
      jwt_secret = "test-secret-key-at-least-32-characters-long"
      [[users]]
      email = "reader@example.com"
      password = "test"
      [[iam]]
      connection = "pair"
      permissions = ["read"]
      members = ["user:reader@example.com"]
      [[iam]]
      connection = "pair"
      permissions = ["write"]
      members = ["user:writer@example.com"]
    `)
    await assert.rejects(run(), /Authentication required/)
    await assert.rejects(run({}, await createToken({ email: 'reader@example.com', name: 'reader' })), /write/)
    assert.equal((await run({}, await createToken({ email: 'writer@example.com', name: 'writer' }))).rowCount, 1)
    assert.equal(audit().actor, 'writer@example.com')
    console.log('CSV imports passed.')
  } finally {
    await db.end()
    await loadConfigFromString(config('pair', ['a', 'b']))
  }
}
