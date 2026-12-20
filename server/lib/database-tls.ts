import { X509Certificate } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { createSecureContext, type SecureContext } from 'node:tls'

export interface DatabaseTls {
  ssl_mode: 'disable' | 'prefer' | 'require' | 'verify-full'
  sslContext?: SecureContext
}

type FileField = 'ssl_ca' | 'ssl_cert' | 'ssl_key'

function readPem(id: string, field: FileField, value: unknown, dir: string): Buffer {
  if (typeof value !== 'string' || !value.trim() || /[\0\r\n]/.test(value)) {
    throw new Error(`Connection ${id}: ${field} must be a non-empty file path`)
  }
  const path = resolve(dir, value)
  try {
    if (!statSync(path).isFile()) throw new Error()
    return readFileSync(path)
  } catch {
    throw new Error(`Connection ${id}: cannot read ${field} file`)
  }
}

// Node silently skips invalid CAs. Parse each PEM certificate before loading
// the bundle so a broken mount fails at startup, even for lazy connections.
function readCa(id: string, value: unknown, dir: string): string[] {
  const pem = readPem(id, 'ssl_ca', value, dir).toString('utf8')
  const certs = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g)
  try {
    if (!certs?.length || certs.length !== pem.split('-----BEGIN CERTIFICATE-----').length - 1) {
      throw new Error()
    }
    for (const cert of certs) new X509Certificate(cert)
    return certs
  } catch {
    throw new Error(`Connection ${id}: ssl_ca must contain valid PEM certificates`)
  }
}

export function parseDatabaseTls(id: string, fields: Record<string, unknown>, dir: string): DatabaseTls {
  const { ssl_mode = 'prefer', ssl_ca, ssl_cert, ssl_key } = fields
  if (ssl_mode !== 'disable' && ssl_mode !== 'prefer' && ssl_mode !== 'require' && ssl_mode !== 'verify-full') {
    throw new Error(`Connection ${id} has invalid ssl_mode`)
  }
  if (ssl_ca === undefined && ssl_cert === undefined && ssl_key === undefined) return { ssl_mode }
  if (ssl_mode === 'disable') {
    throw new Error(`Connection ${id}: ssl_mode = "disable" cannot be combined with TLS files`)
  }
  if ((ssl_cert === undefined) !== (ssl_key === undefined)) {
    throw new Error(`Connection ${id}: ssl_cert and ssl_key must be supplied together`)
  }

  const ca = ssl_ca === undefined ? undefined : readCa(id, ssl_ca, dir)
  const cert = ssl_cert === undefined ? undefined : readPem(id, 'ssl_cert', ssl_cert, dir)
  const key = ssl_key === undefined ? undefined : readPem(id, 'ssl_key', ssl_key, dir)
  try {
    // Validate the pair once, before Postgres.js opens a socket. Never retain
    // the raw private key in the connection details or forward OpenSSL errors.
    return { ssl_mode: 'verify-full', sslContext: createSecureContext({ ca, cert, key }) }
  } catch {
    if (!cert) throw new Error(`Connection ${id}: could not load ssl_ca`)
    throw new Error(`Connection ${id}: check ssl_cert and ssl_key for a matching PEM certificate and unencrypted private key`)
  } finally {
    key?.fill(0)
  }
}
