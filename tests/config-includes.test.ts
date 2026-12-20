import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  getAgents, getAIProviders, getAuditRetentionDays, getAuthConfig, getBanner, getBranding,
  getConnections, getDeployments, getGroups, getIAMRules, getLabels, getUsers, isDemoMode, loadConfig,
  loadConfigFromString, loadDemoConfig,
} from '../server/lib/config'
import { getUserPermissions } from '../server/lib/iam'

let dir: string
let root: string

function write(name: string, content: string) {
  writeFileSync(join(dir, name), content)
}

function include(...names: string[]) {
  write('pgconsole.toml', 'include = ' + JSON.stringify(names))
  return loadConfig(root)
}

function connection(id: string) {
  return '[[connections]]\nid="' + id + '"\nname="Store"\nhost="localhost"\ndatabases=["store"]\nusername="app"\n'
}

const auth = '[auth]\njwt_secret="a-long-test-secret-with-at-least-32-characters"\n'
const user = '[[users]]\nemail="admin@example.com"\n'
const google = '[[auth.providers]]\ntype="google"\nclient_id="app"\nclient_secret="CANARY"\n'
const ai = '[[ai.providers]]\nid="a"\nvendor="openai"\nmodel="model"\napi_key="CANARY"\n'

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pgconsole-config-'))
  root = join(dir, 'pgconsole.toml')
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('config includes', () => {
  it('matches a single file, preserving root and list order while resolving forward references', async () => {
    const base = auth + user + connection('local') + 'labels=["dev"]\n'
    const access = [
      '[[users]]', 'email="reader@example.com"', 'owner=true',
      '[[iam]]', 'connection="prod"', 'permissions=["read"]', 'members=["group:staff"]',
      '[[agents]]', 'id="bot"', 'token="secret"', 'on_behalf_of="reader@example.com"', 'connections=["prod"]',
    ].join('\n')
    const inventory = [
      '[[groups]]', 'id="staff"', 'name="Staff"', 'members=["reader@example.com"]',
      '[[labels]]', 'id="dev"', 'name="Development"', 'color="#123"',
      connection('prod'), connection('staging'),
      '[[iam]]', 'connection="prod"', 'permissions=["explain"]', 'members=["user:reader@example.com"]',
    ].join('\n')
    const snapshot = () => [getUsers(), getGroups(), getAgents(), getLabels(), getConnections(), getIAMRules()]
    await loadConfigFromString([base, access, inventory].join('\n'))
    const expected = snapshot()
    mkdirSync(join(dir, 'db'))
    write('pgconsole.toml', 'include=["access.toml","db/inventory.toml"]\n' + base)
    write('access.toml', access)
    write('db/inventory.toml', inventory)
    await loadConfig(root)
    expect(snapshot()).toEqual(expected)
    expect(getConnections().map(c => c.id)).toEqual(['local', 'prod', 'staging'])
    expect(getUsers().map(u => u.owner)).toEqual([false, true])
    expect(getUserPermissions('reader@example.com', 'prod')).toEqual(new Set(['read', 'explain']))
    expect(getUserPermissions('reader@example.com', 'staging').size).toBe(0)
  })

  it('uses the first user in declared order as the implicit owner', async () => {
    write('a.toml', user)
    write('z.toml', '[[users]]\nemail="first@example.com"')
    await include('z.toml', 'a.toml')
    expect(getUsers().filter(u => u.owner).map(u => u.email)).toEqual(['first@example.com'])
  })

  it('appends deployments in declaration order and detects equivalent origins across files', async () => {
    write('a.toml', '[[deployments]]\nname=" Staging "\nurl="https://STAGING.example.com:443/"\ncolor="#abc"')
    write('b.toml', '[[deployments]]\nname="Local"\nurl="http://localhost:9876"')
    await include('a.toml', 'b.toml')
    expect(getDeployments()).toEqual([
      { name: 'Staging', url: 'https://staging.example.com', color: '#abc' },
      { name: 'Local', url: 'http://localhost:9876' },
    ])
    write('b.toml', '[[deployments]]\nname="Other"\nurl="https://staging.example.com"')
    await expect(include('a.toml', 'b.toml')).rejects.toThrow(/b\.toml.*Duplicate deployment origin.*a\.toml/)
  })

  it('merges disjoint settings and appends both provider lists', async () => {
    write('a.toml', '[general.banner]\ntext="Hello"\n[branding]\nlogo="https://example.com"\n' + auth + google + ai)
    write('b.toml', [
      '[general]', 'external_url="https://example.com"', '[general.banner]', 'color="#123"',
      '[general.audit]', 'retention_days=7', '[branding]', 'logo_link="/home"', user,
      google.replace('"google"', '"oidc"'), 'issuer_url="https://id.example.com"', ai.replace('id="a"', 'id="b"'),
    ].join('\n'))
    await include('a.toml', 'b.toml')
    expect(getBanner()).toEqual({ text: 'Hello', color: '#123' })
    expect(getAuditRetentionDays()).toBe(7)
    expect(getBranding()?.logo_link).toBe('/home')
    expect(getAuthConfig()?.providers.map(p => p.type)).toEqual(['google', 'oidc'])
    expect(getAIProviders().map(p => p.id)).toEqual(['a', 'b'])
  })

  it.each([
    [connection('prod'), connection('prod'), 'Duplicate connection id'],
    [user, user, 'Duplicate user email'],
    [ai, ai, 'Duplicate AI provider ID'],
    [google, google, 'duplicate auth provider type'],
    ['[[agents]]\nid="one"\ntoken="CANARY"', '[[agents]]\nid="two"\ntoken="CANARY"', 'Duplicate agent token'],
    ['[auth]\njwt_secret="CANARY"', auth, 'auth.jwt_secret'],
    ['[general]\nbanner="CANARY"', '[general.banner]\ntext="hello"', 'general.banner'],
    ['[general.banner]\ntext="hello"', '[general]\nbanner="CANARY"', 'general.banner'],
    ['[general.audit]\nretention_days=7', '[general.audit]\nretention_days=7', 'general.audit.retention_days'],
  ])('reports both files for conflict %# without exposing secrets', async (a, b, reason) => {
    write('a.toml', a)
    write('b.toml', b)
    const result = include('a.toml', 'b.toml')
    for (const expected of [reason, 'a.toml', 'b.toml']) await expect(result).rejects.toThrow(expected)
    await expect(result).rejects.not.toThrow('CANARY')
  })

  it('attributes errors to local entries and leaves the previous configuration intact', async () => {
    loadDemoConfig(9999)
    const before = getConnections()
    const rule = '[[iam]]\nconnection="*"\npermissions=["read"]\nmembers=["*"]\n'
    write('one.toml', rule)
    write('two.toml', rule + rule.replace('connection="*"', 'connection="missing"'))
    await expect(include('one.toml', 'two.toml')).rejects.toThrow(/two\.toml \[\[iam\]\] entry 2: IAM rule references unknown connection/)
    expect(isDemoMode()).toBe(true)
    expect(getConnections()).toBe(before)
    write('two.toml', '[general.audit]\nretention_days=0')
    await expect(include('one.toml', 'two.toml')).rejects.toThrow(/two\.toml.*retention_days/)
    write('two.toml', connection('test') + 'password_command = ["CANARY",,]')
    await expect(include('one.toml', 'two.toml')).rejects.toThrow(/^two\.toml: Invalid TOML at line 7, column \d+$/)
    await include('one.toml')
    expect(isDemoMode()).toBe(false)
  })

  it('rejects malformed sections and keeps credentials out of validation errors', async () => {
    write('bad.toml', 'auth = false')
    await expect(include('bad.toml')).rejects.toThrow(/bad\.toml.*expected a table \[auth\]/)
    write('bad.toml', '[general]\naudit = []')
    await expect(include('bad.toml')).rejects.toThrow(/bad\.toml.*expected a table \[general.audit\]/)
    write('bad.toml', '[general]\nexternal_url = "https://user:CANARY@"')
    await expect(include('bad.toml')).rejects.toThrow(/^bad\.toml: general.external_url is not a valid URL$/)
    write('bad.toml', connection('prod') + 'password_command = ["CANARY", 123]')
    const result = include('bad.toml')
    await expect(result).rejects.toThrow(/bad\.toml.*password_command/)
    await expect(result).rejects.not.toThrow('CANARY')
  })

  it('rejects misplaced, nested and inline directives before following them', async () => {
    write('pgconsole.toml', '[general]\ninclude=["x.toml"]')
    await expect(loadConfig(root)).rejects.toThrow(/above the first table/)
    for (const prefix of ['', '[[connections]]\n']) {
      const text = prefix + 'include=["missing.toml"]'
      write('child.toml', text)
      await expect(include('child.toml')).rejects.toThrow(/child.toml.*nested include/)
      await expect(loadConfigFromString(text)).rejects.toThrow(/PGCONSOLE_CONFIG/)
    }
  })

  it('allows an empty list but rejects invalid paths, types and empty fragments', async () => {
    await include()
    expect(getConnections()).toEqual([])
    for (const value of ['"x.toml"', '[1]', '["  "]', '["*.toml"]', '["https://example.com/a"]', JSON.stringify([root])]) {
      write('pgconsole.toml', 'include=' + value)
      await expect(loadConfig(root)).rejects.toThrow(/include/)
    }
    write('blank.toml', '# intentionally blank')
    write('bad.toml', '[iam]\nconnection="*"')
    await expect(include('blank.toml')).rejects.toThrow(/blank.toml.*empty/)
    await expect(include('bad.toml')).rejects.toThrow(/bad.toml.*\[\[iam\]\]/)
    await expect(include('missing.toml')).rejects.toThrow(/entry 1.*missing.toml/)
    await expect(include('.')).rejects.toThrow(/regular/)
    await expect(include('../outside.toml')).rejects.toThrow(/inside/)
    await expect(include('pgconsole.toml')).rejects.toThrow(/already loaded/)
  })

  it.skipIf(process.platform === 'win32')('checks canonical paths and rejects symlink escapes and repeated files', async () => {
    mkdirSync(join(dir, 'nested'))
    write('outside.toml', user)
    write('nested/ok.toml', user)
    symlinkSync('../outside.toml', join(dir, 'nested/escape.toml'))
    symlinkSync('ok.toml', join(dir, 'nested/alias.toml'))
    const parent = dir
    dir = join(dir, 'nested')
    root = join(dir, 'pgconsole.toml')
    try {
      await include('alias.toml')
      await expect(include('escape.toml')).rejects.toThrow(/inside/)
      await expect(include('ok.toml', 'alias.toml')).rejects.toThrow(/already loaded/)
      await expect(include('ok.toml', './ok.toml')).rejects.toThrow(/already loaded/)
    } finally {
      dir = parent
    }
  })

  it.skipIf(process.platform === 'win32')('uses inline Docker config without touching the mounted file', () => {
    const script = readFileSync('docker-entrypoint.sh', 'utf8').replace('/etc/pgconsole.toml', root)
    const run = (inline: string) => execFileSync('/bin/sh', ['-c', script], {
      env: { PATH: dir, PGCONSOLE_CONFIG: inline }, encoding: 'utf8',
    }).trim()
    writeFileSync(join(dir, 'node'), '#!/bin/sh\necho "$@"\n', { mode: 0o755 })
    expect(run('')).toBe('dist/server.mjs')
    write('pgconsole.toml', 'include=["users.toml"]')
    expect(run('')).toBe('dist/server.mjs --config ' + root)
    expect(run(auth)).toBe('dist/server.mjs')
    expect(readFileSync(root, 'utf8')).toBe('include=["users.toml"]')
  })
})
