// Run with pnpm test:databases. Use an isolated cluster on a private Unix socket.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { once } from 'node:events'
import express from 'express'
import { createPromiseClient } from '@connectrpc/connect'
import { createConnectTransport } from '@connectrpc/connect-node'
import { dispatchTool, Principal } from '../../server/mcp'
import { connectRouter } from '../../server/connect'
import { loadConfigFromString } from '../../server/lib/config'
import { getConnectionDetails } from '../../server/lib/db'
import { getSchemaCache, invalidateSchemaCache, refreshSchemaCache } from '../../server/lib/schema-cache'
import { testAllConnections } from '../../server/lib/test-connections'
import { ConnectionService } from '../../src/gen/connection_connect'
import { QueryService } from '../../src/gen/query_connect'
import { AIService } from '../../src/gen/ai_connect'

const dir = mkdtempSync('/tmp/pgconsole-')
const data = `${dir}/data`
let started = false
const server = express().use(connectRouter).listen(0, '127.0.0.1')
try {
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address !== 'string')
  const transport = createConnectTransport({ baseUrl: `http://127.0.0.1:${address.port}`, httpVersion: '1.1' })
  const connections = createPromiseClient(ConnectionService, transport)
  const query = createPromiseClient(QueryService, transport)
  const ai = createPromiseClient(AIService, transport)

  execFileSync('initdb', ['-D', data, '-U', 'postgres', '-A', 'trust', '--locale=C', '-E', 'UTF8'])
  execFileSync('pg_ctl', ['-D', data, '-l', `${dir}/log`, '-o', `-k ${dir} -h '' -p 5432`, 'start'])
  started = true
  function sql(input: string) {
    execFileSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-p', '5432', '-U', 'postgres', 'postgres'], { input })
  }
  sql(`
    CREATE ROLE app LOGIN;
    CREATE DATABASE a;
    CREATE DATABASE b;
    CREATE DATABASE hidden;
    REVOKE CONNECT ON DATABASE postgres, template1, hidden FROM PUBLIC;
    \\c a
    CREATE TABLE orders (a_id int);
    \\c b
    CREATE TABLE orders (b_id int);
  `)
  const config = (id: string, names: string[]) => `
    [[connections]]
    id = "${id}"
    name = "${id}"
    host = "${dir}"
    username = "app"
    ssl_mode = "disable"
    databases = ${JSON.stringify(names)}
    default_database = "a"
  `
  await loadConfigFromString(config('wild', ['*']) + config('fixed', ['a']) + config('pair', ['b', 'a']))
  await testAllConnections()
  const discover = async () => (await connections.listDatabases({ connectionId: 'wild' })).databases
  assert.deepEqual(await discover(), ['a', 'b'])
  sql('GRANT CONNECT ON DATABASE hidden TO app')
  assert.deepEqual(await discover(), ['a', 'b', 'hidden'])
  sql('REVOKE CONNECT ON DATABASE hidden FROM app')
  assert.deepEqual(await discover(), ['a', 'b'])
  assert.deepEqual((await connections.listDatabases({ connectionId: 'pair' })).databases, ['b', 'a'])
  await assert.rejects(query.getSchemas({ connectionId: 'fixed', database: 'b' }), /not allowed/)

  async function currentDatabase(database?: string) {
    const stream = query.executeSQL({ connectionId: 'pair', database, sql: 'SELECT current_database()' })
    for await (const result of stream) {
      assert.equal(result.error, '')
      if (result.rows.length) return result.rows[0].values[0]
    }
    assert.fail('Missing query result')
  }
  assert.deepEqual(await Promise.all([currentDatabase(), currentDatabase('b')]), ['a', 'b'])

  for (const database of ['a', 'b']) {
    const target = { connectionId: 'wild', database }
    const { columns } = await query.getColumns({ ...target, schema: 'public', table: 'orders' })
    assert.equal(columns[0].name, database + '_id')
    const refresh = await ai.refreshSchemaCache({ ...target, schemas: ['public'] })
    assert(refresh.success, refresh.error)
  }
  assert.match(getSchemaCache('wild', 'a', ['public'])!.formatted, /a_id/)
  assert.match(getSchemaCache('wild', 'b', ['public'])!.formatted, /b_id/)
  assert.equal(getSchemaCache('wild', 'a', ['other']), undefined)

  const wildA = { connectionId: 'wild', database: 'a' }
  const details = getConnectionDetails(wildA)
  await refreshSchemaCache('wild', details, [], '17')
  await refreshSchemaCache('wild', details, ['public', 'other'], '17')
  await refreshSchemaCache('pair', getConnectionDetails({ ...wildA, connectionId: 'pair' }), [], '17')
  assert.match(getSchemaCache('wild', 'a', [])!.formatted, /a_id/)
  assert.match(getSchemaCache('wild', 'a', ['other', 'public'])!.formatted, /a_id/)
  sql('\\c a\nALTER TABLE orders ADD COLUMN after_refresh text')
  const refreshed = await ai.refreshSchemaCache({ ...wildA, schemas: ['public'] })
  assert(refreshed.success, refreshed.error)
  assert.match(getSchemaCache('wild', 'a', ['public'])!.formatted, /after_refresh/)
  assert.equal(getSchemaCache('wild', 'a', []), undefined)
  assert.equal(getSchemaCache('wild', 'a', ['public', 'other']), undefined)
  assert.match(getSchemaCache('wild', 'b', ['public'])!.formatted, /b_id/)
  assert.match(getSchemaCache('pair', 'a', [])!.formatted, /a_id/)

  const pending = refreshSchemaCache('wild', details, [], '17')
  invalidateSchemaCache('wild', 'a')
  await pending
  assert.equal(getSchemaCache('wild', 'a', []), undefined)

  await query.auditExport({ connectionId: 'pair', database: 'b', sql: 'SELECT 1', format: 'csv', rowCount: 1 })
  const { entries } = await query.getAuditLogEntries({ connectionId: 'pair' })
  assert.equal(entries.find(e => e.action === 'data.export')?.database, 'b')
  assert.deepEqual(entries.filter(e => e.action === 'sql.execute').map(e => e.database).sort(), ['a', 'b'])
  const agent = new Principal({ id: 'test', name: 'Test', token: 'fixture' })
  const list = await dispatchTool(agent, 'list_databases', { connection: 'wild' })
  assert.deepEqual(JSON.parse(list.content[0].text).databases, ['a', 'b'])
  const result = await dispatchTool(agent, 'query', { connection: 'pair', database: 'b', sql: 'SELECT current_database()' })
  assert.deepEqual(JSON.parse(result.content[0].text).rows, [{ current_database: 'b' }])
  console.log('Database discovery, routing, schema isolation and auditing passed.')
} finally {
  server.close()
  if (started) execFileSync('pg_ctl', ['-D', data, '-m', 'fast', 'stop'])
  rmSync(dir, { recursive: true, force: true })
}
