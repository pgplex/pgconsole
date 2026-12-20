import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { rootCertificates } from 'node:tls'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadConfig, loadConfigFromString } from '../server/lib/config'
import { getConnectionDetails } from '../server/lib/db'

const base = `
[[connections]]
id = "store"
name = "Store"
host = "db.example.com"
databases = ["store"]
username = "app"
lazy = true
`
const details = () => getConnectionDetails({ connectionId: 'store' })

describe('database TLS', () => {
  it.each(['disable', 'prefer', 'require', 'verify-full'])('preserves %s without files', async mode => {
    await loadConfigFromString(base + `ssl_mode = "${mode}"`)
    expect(details().sslMode).toBe(mode)
    expect(details().sslContext).toBeUndefined()
  })

  it('defaults to prefer without files', async () => {
    await loadConfigFromString(base)
    expect(details().sslMode).toBe('prefer')
  })

  it.each([
    ['ssl_mode = "invalid"', /invalid ssl_mode/],
    ['ssl_mode = "disable"\nssl_ca = "ca.pem"', /disable.*TLS files/],
    ['ssl_cert = "client.crt"', /ssl_cert and ssl_key/],
    ['ssl_key = "client.key"', /ssl_cert and ssl_key/],
    ['ssl_ca = 123', /ssl_ca must be/],
    ['ssl_ca = "  "', /ssl_ca must be/],
    ['ssl_ca = "missing-CANARY.pem"', /Connection store: cannot read ssl_ca file$/],
  ] as const)('rejects %s even for a lazy connection', async (fields, error) => {
    await expect(loadConfigFromString(base + fields)).rejects.toThrow(error)
  })

  describe('PEM files', () => {
    let dir: string
    let ca: string
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'pgconsole-tls-'))
      ca = join(dir, 'ca.pem')
      writeFileSync(ca, rootCertificates.slice(0, 2).join('\n'))
    })
    afterEach(() => rmSync(dir, { recursive: true, force: true }))

    it('loads bundles once relative to the root config, including split connections', async () => {
      mkdirSync(join(dir, 'nested'))
      const root = join(dir, 'pgconsole.toml')
      writeFileSync(root, 'include = ["nested/store.toml"]')
      writeFileSync(join(dir, 'nested/store.toml'), base + 'ssl_ca = "ca.pem"')
      await loadConfig(root)
      const context = details().sslContext
      expect(context).toBeDefined()
      expect(details().sslMode).toBe('verify-full')
      rmSync(ca)
      expect(details().sslContext).toBe(context)
      await expect(loadConfig(root)).rejects.toThrow(/store\.toml.*cannot read ssl_ca/)
    })

    it.each(['prefer', 'require', 'verify-full'])('enforces verification with %s and a CA in inline config', async mode => {
      const path = JSON.stringify(relative(process.cwd(), ca))
      await loadConfigFromString(base + `ssl_mode = "${mode}"\nssl_ca = ${path}`)
      expect(details().sslMode).toBe('verify-full')
      expect(details().sslContext).toBeDefined()
    })

    it.each([
      '',
      'invalid',
      rootCertificates[0] + '\n-----BEGIN CERTIFICATE-----\ninvalid\n-----END CERTIFICATE-----',
    ])('rejects empty or malformed CA bundles (case %#)', async pem => {
      writeFileSync(ca, pem)
      await expect(loadConfigFromString(base + `ssl_ca = "${ca}"`)).rejects.toThrow(/ssl_ca must contain valid PEM/)
    })

    it('rejects invalid client credentials without leaking paths or key contents', async () => {
      const key = join(dir, 'CANARY.key')
      writeFileSync(key, 'invalid CANARY private key')
      const config = base + `ssl_cert = "${ca}"\nssl_key = "${key}"`
      const error = await loadConfigFromString(config).catch((e: Error) => e)
      expect(error).toBeInstanceOf(Error)
      expect(String(error)).toMatch(/Connection store: .*ssl_cert and ssl_key/)
      expect(String(error)).not.toContain('CANARY')
    })
  })
})
