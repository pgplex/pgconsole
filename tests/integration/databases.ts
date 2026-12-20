// Run with pnpm test:databases. Use an isolated cluster on a private Unix socket.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import express from 'express'
import cookieParser from 'cookie-parser'
import { auditExport } from '../../server/lib/audit'
import { createToken } from '../../server/lib/auth'
import { createPromiseClient } from '@connectrpc/connect'
import { createConnectTransport } from '@connectrpc/connect-node'
import { dispatchTool, Principal } from '../../server/mcp'
import { connectRouter } from '../../server/connect'
import { createTableExportRouter } from '../../server/table-export'
import { checkTableExports } from './table-export'
import { checkCsvImports } from './csv-import'
import { checkDatabaseTls } from './database-tls'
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
const server = express()
  .use(cookieParser())
  .use('/short', createTableExportRouter({ startupMs: 500, totalMs: 1500 }))
  .use(createTableExportRouter())
  .use(connectRouter)
  .listen(0, '127.0.0.1')
try {
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address !== 'string')
  const transport = createConnectTransport({ baseUrl: `http://127.0.0.1:${address.port}`, httpVersion: '1.1' })
  const connections = createPromiseClient(ConnectionService, transport)
  const query = createPromiseClient(QueryService, transport)
  const ai = createPromiseClient(AIService, transport)

  execFileSync('initdb', ['-D', data, '-U', 'postgres', '-A', 'trust', '--locale=C', '-E', 'UTF8'])
  writeFileSync(`${data}/pg_hba.conf`, `local hidden rotating reject
local all rotating scram-sha-256
local all all trust
`)
  execFileSync('pg_ctl', ['-D', data, '-l', `${dir}/log`, '-o', `-k ${dir} -h '' -p 5432`, 'start'])
  started = true
  function sql(input: string) {
    execFileSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-p', '5432', '-U', 'postgres', 'postgres'], { input })
  }
  sql(`
    CREATE ROLE app LOGIN;
    SET password_encryption = 'scram-sha-256';
    CREATE ROLE rotating LOGIN PASSWORD 'first';
    CREATE DATABASE a;
    CREATE DATABASE b;
    CREATE DATABASE hidden;
    REVOKE CONNECT ON DATABASE postgres, template1, hidden FROM PUBLIC;
    \\c a
    CREATE TABLE orders (a_id int);
    CREATE TABLE cancellation_probe (id int);
    GRANT INSERT, SELECT ON cancellation_probe TO rotating;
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
  auditExport('guest', 'pair', 'b', 'SELECT * FROM large_table', 3_000_000_000, 'csv', { success: false, duration_ms: 1200, error: 'Export cancelled.' })
  const { entries } = await query.getAuditLogEntries({ connectionId: 'pair' })
  const large = entries.find(e => e.sql === 'SELECT * FROM large_table')
  assert.equal(large?.rowCount, 3_000_000_000n)
  assert.equal(large?.success, false)
  assert.equal(large?.error, 'Export cancelled.')
  const grid = entries.find(e => e.action === 'data.export' && e.sql === 'SELECT 1')
  assert.equal(grid?.database, 'b')
  assert.equal(grid?.success, true)
  assert.deepEqual(entries.filter(e => e.action === 'sql.execute').map(e => e.database).sort(), ['a', 'b'])
  const agent = new Principal({ id: 'test', name: 'Test', token: 'fixture' })
  const list = await dispatchTool(agent, 'list_databases', { connection: 'wild' })
  assert.deepEqual(JSON.parse(list.content[0].text).databases, ['a', 'b'])
  const result = await dispatchTool(agent, 'query', { connection: 'pair', database: 'b', sql: 'SELECT current_database()' })
  assert.deepEqual(JSON.parse(result.content[0].text).rows, [{ current_database: 'b' }])
  await checkCsvImports(query, dir, sql, config)
  await checkTableExports(`http://127.0.0.1:${address.port}`, dir, sql, config)

  // Use a real helper and SCRAM on the private socket. A counter records every refresh.
  const counter = `${dir}/calls`
  const passwordFile = `${dir}/password`
  writeFileSync(counter, '')
  const calls = () => readFileSync(counter, 'utf8').length
  const command = [process.execPath, '-e', `
    const fs = require('node:fs')
    fs.appendFileSync(process.argv[1], 'x')
    const send = () => {
      if (fs.existsSync(process.argv[2])) process.stdout.write(fs.readFileSync(process.argv[2]))
      else setTimeout(send, 20)
    }
    send()
  `, counter, passwordFile]
  const dynamic = config('rotating', ['*']).replace('username = "app"', 'username = "rotating"') + `
    lazy = true
    password_command = ${JSON.stringify(command)}
    password_cache_ttl = "1h"
  `
  const connectionId = 'rotating'
  await loadConfigFromString(dynamic + `
    [auth]
    jwt_secret = "test-secret-key-at-least-32-characters-long"
    [[users]]
    email = "granted@example.com"
    password = "test"
    [[iam]]
    connection = "rotating"
    permissions = ["read"]
    members = ["user:granted@example.com"]
  `)
  const token = await createToken({ email: 'denied@example.com', name: 'Denied' })
  await assert.rejects(connections.listDatabases({ connectionId }, {
    headers: { cookie: `pgconsole_token=${token}` },
  }), /not found/i)
  await assert.rejects(dispatchTool(agent, 'list_databases', { connection: connectionId }), /not accessible/)
  await loadConfigFromString(dynamic)
  await testAllConnections()
  const listed = await connections.listConnections({})
  assert.equal(listed.connections[0].hasPassword, true)
  assert.doesNotMatch(JSON.stringify(listed), /password_command|appendFileSync/)
  assert.equal(calls(), 0)

  const target = { connectionId, database: 'a' }
  const execute = async (sql: string, queryId?: string) => {
    const errors: string[] = []
    for await (const item of query.executeSQL({ ...target, sql, queryId })) {
      if (item.error) errors.push(item.error)
    }
    return errors
  }

  // Hold the shared helper until cancellation has been acknowledged, before any PID exists.
  const pendingId = 'before-login'
  const pendingWrite = execute('INSERT INTO cancellation_probe VALUES (1)', pendingId)
  for (let i = 0; calls() === 0 && i < 200; i++) await delay(10)
  assert.equal(calls(), 1)
  const other = query.getSchemas({ connectionId, database: 'b' })
  const cancelled = await query.cancelQuery({ ...target, queryId: pendingId })
  writeFileSync(passwordFile, 'first')
  assert.equal(cancelled.cancelled, true)
  assert.deepEqual(await pendingWrite, ['Query cancelled'])
  await other
  const probe = await dispatchTool(agent, 'query', { connection: connectionId, sql: 'SELECT * FROM cancellation_probe' })
  assert.deepEqual(JSON.parse(probe.content[0].text).rows, [])
  assert.equal(calls(), 1)

  await Promise.all([
    connections.listDatabases({ connectionId }),
    query.getSchemas({ connectionId, database: 'b' }),
  ])
  assert.equal((await ai.refreshSchemaCache({ ...target, schemas: ['public'] })).success, true)
  const mcpQuery = (sql: string) => dispatchTool(agent, 'query', { connection: connectionId, sql })
  await mcpQuery('SELECT 1')
  const queryId = 'slow'
  for await (const item of query.executeSQL({ ...target, queryId, sql: 'SELECT pg_sleep(5)' })) {
    if (item.error) {
      assert.match(item.error, /canceling statement/)
      break
    }
    assert.equal((await query.cancelQuery({ ...target, queryId })).cancelled, true)
  }
  for (const code of ['28P01', '28000']) {
    const errors = await execute(`DO $$ BEGIN RAISE EXCEPTION 'fixture' USING ERRCODE = '${code}'; END $$`)
    assert.match(errors[0], /fixture/)
  }
  assert.equal((await connections.testConnection({ id: connectionId })).success, true)
  assert.equal(calls(), 1)

  sql("ALTER ROLE rotating PASSWORD 'second'")
  writeFileSync(passwordFile, 'second')
  assert.match((await execute('SELECT 1'))[0], /password authentication failed/)
  assert.equal(calls(), 1)
  await mcpQuery('SELECT 1')
  assert.equal(calls(), 2)
  // HBA rejection also returns FATAL 28000. Evict before translating the driver error.
  await assert.rejects(query.getSchemas({ connectionId, database: 'hidden' }), /pg_hba.conf/)
  assert.deepEqual(await execute('SELECT 1'), [])
  assert.equal(calls(), 3)

  // A separate login for cancellation may fail. Keep reading the original stream
  // and retry cancellation against the same query once the credential is valid.
  await loadConfigFromString(dynamic.replace('password_cache_ttl = "1h"', 'password_cache_ttl = "0s"'))
  const retryId = 'retry-cancel'
  const slow = query.executeSQL({ ...target, queryId: retryId, sql: 'SELECT pg_sleep(8)' })
  const stream = slow[Symbol.asyncIterator]()
  const running = await stream.next()
  assert(!running.done && running.value.backendPid)
  writeFileSync(passwordFile, 'wrong')
  const failed = await query.cancelQuery({ ...target, queryId: retryId })
  assert.equal(failed.cancelled, false)
  assert.match(failed.error, /password authentication failed/)
  writeFileSync(passwordFile, 'second')
  assert.equal((await query.cancelQuery({ ...target, queryId: retryId })).cancelled, true)
  const stopped = await stream.next()
  assert(!stopped.done)
  assert.match(stopped.value.error, /canceling statement/)
  assert.equal((await stream.next()).done, true)

  const failing = [process.execPath, '-e', 'console.log("CANARY-out"); console.error("CANARY-err"); process.exitCode=1', 'CANARY-arg']
  await loadConfigFromString(config('failing', ['a']) + `password_command = ${JSON.stringify(failing)}`)
  const safeError = 'Connection failing: password command exited unsuccessfully'
  await assert.rejects(testAllConnections(), error => error instanceof Error && error.message.endsWith(safeError) && !error.message.includes('CANARY'))
  assert.equal((await connections.testConnection({ id: 'failing' })).error, safeError)
  await assert.rejects(dispatchTool(agent, 'query', { connection: 'failing', sql: 'SELECT 1' }), { message: safeError })
  for await (const item of query.executeSQL({ connectionId: 'failing', sql: 'SELECT 1' })) assert.equal(item.error, safeError)
  const audit = await query.getAuditLogEntries({ connectionId: 'failing' })
  assert.equal(audit.entries.length, 2)
  assert.doesNotMatch(JSON.stringify(audit), /CANARY/)
  console.log('Dynamic password checks passed.')
  console.log('Database discovery, routing, schema isolation and auditing passed.')
  await checkDatabaseTls(dir, sql)
} finally {
  server.close()
  if (started) execFileSync('pg_ctl', ['-D', data, '-m', 'fast', 'stop'])
  rmSync(dir, { recursive: true, force: true })
}
