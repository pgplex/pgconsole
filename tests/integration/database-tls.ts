import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { appendFileSync, chmodSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { loadConfigFromString } from '../../server/lib/config'
import { getConnectionDetails, withConnection } from '../../server/lib/db'
import { testAllConnections } from '../../server/lib/test-connections'

// Run last: the rest of the suite only needs a private Unix socket.
export async function checkDatabaseTls(dir: string, sql: (input: string) => void) {
  const data = `${dir}/data`
  const openssl = (...args: string[]) => execFileSync('openssl', args, { cwd: data, stdio: 'pipe' })
  const key = ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes']
  openssl('req', '-x509', ...key, '-days', '1', '-subj', '/CN=Test CA', '-addext', 'basicConstraints=critical,CA:TRUE',
    '-keyout', 'ca.key', '-out', 'ca.crt')
  for (const [name, cn, usage] of [
    ['server', 'server', 'subjectAltName=IP:127.0.0.1\nextendedKeyUsage=serverAuth'],
    ['client', 'app', 'extendedKeyUsage=clientAuth'],
  ]) {
    writeFileSync(`${data}/extensions`, usage + '\n')
    openssl('req', '-new', ...key, '-subj', '/CN=' + cn, '-keyout', name + '.key', '-out', name + '.csr')
    openssl('x509', '-req', '-days', '1', '-in', name + '.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key',
      '-CAcreateserial', '-extfile', 'extensions', '-out', name + '.crt')
  }
  chmodSync(`${data}/server.key`, 0o600)

  const password = randomUUID()
  sql(`SET password_encryption = 'scram-sha-256'; CREATE ROLE tls_reader LOGIN PASSWORD '${password}';`)
  appendFileSync(`${data}/pg_hba.conf`, 'hostssl a app 127.0.0.1/32 cert\nhostssl a tls_reader 127.0.0.1/32 scram-sha-256\n')
  appendFileSync(`${data}/postgresql.conf`, "\nssl = on\nssl_ca_file = 'ca.crt'\n")
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const address = probe.address()
  assert(address && typeof address !== 'string')
  const port = address.port
  probe.close()
  await once(probe, 'close')
  execFileSync('pg_ctl', ['-D', data, '-l', `${dir}/log`, '-o', `-k ${dir} -h 127.0.0.1 -p ${port}`, 'restart'])

  const base = `
    [[connections]]
    id = "secure"
    name = "TLS"
    host = "127.0.0.1"
    port = ${port}
    databases = ["a"]
    ssl_ca = "${data}/ca.crt"
  `
  const client = `
    username = "app"
    ssl_cert = "${data}/client.crt"
    ssl_key = "${data}/client.key"
  `
  const reader = `username = "tls_reader"\npassword = "${password}"\n`
  const inspect = (connectionId: string) => withConnection(getConnectionDetails({ connectionId }), async db => {
    const [row] = await db`SELECT ssl, client_dn FROM pg_stat_ssl WHERE pid = pg_backend_pid()`
    assert.equal(row.ssl, true)
    return row.client_dn
  })

  await loadConfigFromString(base + client + base.replace('"secure"', '"reader"') + reader)
  await testAllConnections()
  assert.equal(await inspect('reader'), null)
  assert.match(await inspect('secure'), /CN=app/)
  await loadConfigFromString(base + 'username = "app"')
  await assert.rejects(inspect('secure'), /client certificate/i)
  await loadConfigFromString(base.replace('127.0.0.1', 'localhost') + reader)
  await assert.rejects(inspect('secure'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })
  // The client pair is valid on its own, but the private CA is not in Node's trust store.
  await loadConfigFromString(base.replace(/ssl_ca = .*/, '') + client)
  await assert.rejects(inspect('secure'), /certificate|issuer/i)
  await loadConfigFromString(base.replace('ca.crt', 'client.crt') + reader)
  await assert.rejects(inspect('secure'), /certificate|issuer/i)
  await assert.rejects(loadConfigFromString(base + client.replace('client.key', 'server.key')), /ssl_cert and ssl_key/)
  console.log('TLS verification and client certificate authentication passed.')
}
