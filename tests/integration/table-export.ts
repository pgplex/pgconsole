import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import postgres from 'postgres'
import { createToken } from '../../server/lib/auth'
import { listAuditEvents } from '../../server/lib/audit'
import { loadConfigFromString } from '../../server/lib/config'

export async function checkTableExports(
  origin: string, dir: string, sql: (input: string) => void, config: (id: string, names: string[]) => string,
) {
  sql(String.raw`
    \c b
    CREATE TABLE sales (id int, total numeric) PARTITION BY RANGE(id);
    CREATE TABLE sales_default PARTITION OF sales DEFAULT;
    INSERT INTO sales SELECT i, 9007199254740993.123 FROM generate_series(1, 300) i;
    ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
    CREATE POLICY allowed_rows ON sales FOR SELECT TO app USING (id <= 256);
    CREATE VIEW recent AS SELECT * FROM sales;
    CREATE TABLE interrupted (id int, payload text);
    INSERT INTO interrupted SELECT i, repeat('x', 4096) FROM generate_series(1, 4096) i;
    ALTER TABLE interrupted ENABLE ROW LEVEL SECURITY;
    CREATE POLICY fail_late ON interrupted FOR SELECT TO app USING (1 / (id - 129) < 2);
    GRANT SELECT ON interrupted TO app;
    CREATE TABLE empty_table (id integer, name text);
    CREATE SCHEMA "with.dot";
    CREATE TABLE "with.dot"."a""b" ("=id" int, a text, b text, c text, d text, details jsonb);
    INSERT INTO "with.dot"."a""b" VALUES (-42, NULL, '', E'a,"b"\n\t雪', ' =SUM(B1)', '{"key":true}');
    GRANT USAGE ON SCHEMA "with.dot" TO app;
    GRANT SELECT ON sales, recent, empty_table, "with.dot"."a""b" TO app;
  `)
  const defaults = { connectionId: 'pair', database: 'b', schema: 'public', table: 'sales', format: 'csv' }
  function download(fields: Record<string, string> = {}, headers = {}, signal?: AbortSignal, short = false) {
    const endpoint = short ? '/short/api/export/table?downloadId=test-1' : '/api/export/table'
    return fetch(origin + endpoint, {
      method: 'POST', headers: { origin, ...headers }, signal,
      body: new URLSearchParams({ ...defaults, ...fields }),
    })
  }
  const events = () => listAuditEvents('pair', 100).filter(e => e.action === 'data.export')
  async function waitForAudit(previous: number) {
    const deadline = Date.now() + 5000
    while (events().length === previous) {
      assert(Date.now() < deadline, 'Export did not release the database connection')
      await delay(20)
    }
    assert.equal(events().length, previous + 1)
    return events()[0]
  }
  const previousCount = events().length
  const response = await download()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-disposition')!, /attachment; filename="b.public.sales.csv"/)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const lines = (await response.text()).trimEnd().split('\r\n')
  assert.equal(lines.shift(), 'id,total')
  assert.equal(lines.length, 256)
  assert(lines.every(line => line.endsWith(',9007199254740993.123')))
  assert.equal(new Set(lines).size, 256)
  assert.equal(events().length, previousCount + 1)
  assert.equal(events()[0].row_count, 256)
  assert.equal(events()[0].success, true)
  assert.equal(events()[0].database, 'b')
  assert(!JSON.stringify(events()).includes('9007199254740993'))
  const json = await (await download({ format: 'json' })).text()
  assert.match(json, /9007199254740993\.123/)
  assert.equal(JSON.parse(json).length, 256)
  const special = { schema: 'with.dot', table: 'a"b' }
  assert.equal(await (await download(special)).text(),
    `'=id,a,b,c,d,details\r\n-42,,"","a,""b""\n\t雪",' =SUM(B1),"{""key"": true}"\r\n`)
  assert.deepEqual(await (await download({ ...special, format: 'json' })).json(),
    [{ '=id': -42, a: null, b: '', c: 'a,"b"\n\t雪', d: ' =SUM(B1)', details: { key: true } }])
  assert.equal(await (await download({ table: 'empty_table', format: 'tsv' })).text(), 'id\tname\r\n')
  assert.deepEqual(await (await download({ table: 'empty_table', format: 'json' })).json(), [])
  assert.equal((await download({ table: 'recent' })).status, 404)
  assert.equal((await download({ table: 'orders' })).status, 403)
  assert.equal(events()[0].success, false)
  assert.equal((await download({ database: 'a' })).status, 404)
  assert.equal((await download({ database: 'hidden' })).status, 403)
  assert.equal((await download({ database: '' })).status, 400)
  assert.equal((await download({ format: 'markdown' })).status, 400)
  assert.equal((await download({ sql: 'SELECT 1' })).status, 400)
  assert.equal((await download({}, { origin: 'https://other.example' })).status, 403)

  // The second fetch fails after the first batch has been written. The client
  // must see an interrupted response, never a successful truncated file.
  await assert.rejects(async () => (await download({ table: 'interrupted' })).text())
  assert.equal(events()[0].success, false)
  assert.equal(events()[0].row_count, 128)

  // Stop a slow reader while the server is under backpressure.
  sql(String.raw`\c b
    DROP POLICY fail_late ON interrupted;
    ALTER TABLE interrupted DISABLE ROW LEVEL SECURITY;`)
  const beforeCancel = events().length
  const reader = await download({ table: 'interrupted' })
  assert.equal(reader.status, 200)
  await reader.body!.cancel()
  await waitForAudit(beforeCancel)
  assert.equal(events()[0].error, 'Export cancelled.')
  assert(events()[0].row_count < 4096)

  // Disconnect during lock acquisition. Cancellation must reach PostgreSQL
  // before the conflicting lock is released.
  const db = postgres({ host: dir, port: 5432, username: 'postgres', database: 'b', max: 2 })
  try {
    await db.begin(async tx => {
      await tx.unsafe('LOCK TABLE sales IN ACCESS EXCLUSIVE MODE')
      const controller = new AbortController()
      const beforeLock = events().length
      const pending = download({}, {}, controller.signal)
      const deadline = Date.now() + 5000
      while (!(await db`SELECT 1 FROM pg_stat_activity WHERE datname='b' AND usename='app' AND wait_event_type='Lock'`).length) {
        assert(Date.now() < deadline, 'Export did not wait for the lock')
        await delay(20)
      }
      controller.abort()
      await assert.rejects(pending, { name: 'AbortError' })
      await waitForAudit(beforeLock)
      assert.equal(events()[0].success, false)
      assert.equal(events()[0].error, 'Export cancelled.')
      assert.equal(events()[0].row_count, 0)

      // The startup deadline must cancel a waiting query while we still hold the lock.
      const beforeTimeout = events().length
      const timedOut = await download({}, {}, AbortSignal.timeout(5000), true)
      assert.equal(timedOut.status, 504)
      assert.equal(timedOut.headers.get('set-cookie'), null)
      assert.equal(timedOut.headers.get('content-disposition'), null)
      const message = await timedOut.text()
      assert.match(message, /timed out before the download started/)
      const event = await waitForAudit(beforeTimeout)
      assert.equal(event.success, false)
      assert.equal(event.error, message)
      assert.equal(event.row_count, 0)
    })
    // A retry after the lock is released can use the same target.
    const retry = await download({ format: 'json' }, {}, undefined, true)
    assert.match(retry.headers.get('set-cookie')!, /^pgconsole_export_test-1=1; Max-Age=60;/)
    assert.equal((await retry.json()).length, 256)

    // Don't read the body until the total deadline has interrupted a blocked write.
    const beforeStall = events().length
    const stalled = await download({ table: 'interrupted' }, {}, undefined, true)
    assert.equal(stalled.status, 200)
    const event = await waitForAudit(beforeStall)
    assert.equal(event.success, false)
    assert.equal(event.error, 'Export exceeded the time limit.')
    assert(event.row_count > 0 && event.row_count < 4096)
    await db.begin(tx => tx.unsafe('LOCK TABLE interrupted IN ACCESS EXCLUSIVE MODE NOWAIT'))
    await assert.rejects(stalled.text())
  } finally {
    await db.end()
  }

  await loadConfigFromString(config('pair', ['a', 'b']) + `
    [auth]
    jwt_secret = "test-secret-key-at-least-32-characters-long"
    [[users]]
    email = "reader@example.com"
    password = "test"
    [[iam]]
    connection = "pair"
    permissions = ["read"]
    members = ["user:reader@example.com", "user:both@example.com"]
    [[iam]]
    connection = "pair"
    permissions = ["export"]
    members = ["user:exporter@example.com", "user:both@example.com"]
  `)
  assert.equal((await download()).status, 401)
  for (const name of ['reader', 'exporter', 'both']) {
    const email = name + '@example.com'
    const token = await createToken({ email, name })
    const response = await download({}, { cookie: 'pgconsole_token=' + token })
    assert.equal(response.status, name === 'both' ? 200 : 403)
    await response.text()
  }
  assert.equal(events()[0].actor, 'both@example.com')
  console.log('Whole-table exports passed.')
}
