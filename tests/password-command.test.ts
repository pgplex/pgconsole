import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inspect } from 'node:util'
import { spawnSync } from 'node:child_process'
import { getConnections, loadConfigFromString } from '../server/lib/config'
import { parsePasswordCommand, passwordResolver, PasswordResolver, runPasswordCommand } from '../server/lib/password-command'

const command = { id: 'prod', argv: ['helper'], ttlMs: 1000 }
const config = `
[[connections]]
id = "prod"
name = "Production"
host = "db.example.com"
databases = ["app", "billing"]
username = "app"
`
const run = (script: string, ...args: string[]) =>
  runPasswordCommand({ ...command, argv: [process.execPath, '-e', script, '--', ...args] })

describe('password configuration', () => {
  it.each([
    'password_command = "canary"',
    'password_command = []',
    'password_command = ["  ", "canary"]',
    'password_command = ["helper", 1]',
    'password_command = ["helper", "a\\u0000b"]',
    'password_command = ["helper"]\npassword = ""',
    'password_cache_ttl = "1m"',
    ...['"1.5m"', '"-1s"', '"1d"', '"1"', '"10m "', '"999999999999999h"', '30'].map(ttl =>
      `password_command = ["canary"]\npassword_cache_ttl = ${ttl}`),
  ])('rejects %s without including the value', async fields => {
    const result = loadConfigFromString(config + fields)
    await expect(result).rejects.toThrow(/Connection prod: .*password/)
    await expect(result).rejects.not.toThrow(/canary/)
  })

  it('keeps command arguments out of TOML syntax errors', async () => {
    await expect(loadConfigFromString(config + 'password_command = ["CANARY",,]'))
      .rejects.toThrow(/^Invalid TOML at line \d+, column \d+$/)
  })

  it('keeps static and omitted passwords and normalizes TTLs once', async () => {
    await loadConfigFromString(config)
    expect(getConnections()[0].password_command).toBeUndefined()
    await loadConfigFromString(config + 'password = "pw"')
    expect(getConnections()[0].password).toBe('pw')
    for (const [ttl, expected] of [[undefined, 0], ['0s', 0], ['5s', 5000], ['10m', 600000], ['1h', 3600000]]) {
      expect(parsePasswordCommand('prod', { password_command: ['helper', ' a '], password_cache_ttl: ttl }))
        .toEqual({ ...command, argv: ['helper', ' a '], ttlMs: expected })
    }
  })

  it('isolates resolvers by configuration entry and load', async () => {
    const first = config + 'password_command = ["cmd"]'
    await loadConfigFromString(first + first.replace('id = "prod"', 'id = "second"'))
    const [a, b] = getConnections()
    const resolver = passwordResolver(a.password_command!)
    expect(passwordResolver(a.password_command!)).toBe(resolver)
    expect(passwordResolver(b.password_command!)).not.toBe(resolver)
    await loadConfigFromString(first)
    expect(passwordResolver(getConnections()[0].password_command!)).not.toBe(resolver)
  })
})

describe('connection password cache', () => {
  it.each([0, 1000])('coalesces concurrent requests with TTL %i', async ttlMs => {
    const helper = vi.fn(async () => 'one')
    const resolver = new PasswordResolver({ ...command, ttlMs }, helper)
    const results = await Promise.all(Array.from({ length: 20 }, () => resolver.get()))
    expect(new Set(results).size).toBe(1)
    expect(helper).toHaveBeenCalledTimes(1)
    await resolver.get()
    expect(helper).toHaveBeenCalledTimes(ttlMs ? 1 : 2)
  })

  it('ages from completion, rejects all waiters at expiry and recovers without stale fallback', async () => {
    let time = 0
    const helper = vi.fn().mockResolvedValueOnce('first').mockRejectedValueOnce(new Error('failed')).mockResolvedValue('second')
    const resolver = new PasswordResolver(command, helper, () => time)
    const pending = resolver.get()
    time = 5000
    const first = await pending
    time = 5999
    expect(await resolver.get()).toBe(first)
    time++
    expect(helper).toHaveBeenCalledTimes(1)
    const waiters = await Promise.allSettled([resolver.get(), resolver.get()])
    expect(waiters.map(r => r.status)).toEqual(['rejected', 'rejected'])
    expect(helper).toHaveBeenCalledTimes(2)
    expect((await resolver.get()).password).toBe('second')
  })

  it.each(['28P01', '28000'])('evicts only the rejected generation on FATAL %s', async code => {
    const resolver = new PasswordResolver(command, async () => 'token')
    const first = await resolver.get()
    for (const error of [{ severity: 'ERROR', severity_local: 'FATAL', code }, { code, severity_local: 'FATAL' }, { severity: 'FATAL', code: '08006' }, null]) {
      resolver.onError(first.generation, error)
      expect(await resolver.get()).toBe(first)
    }
    // Postgres.js maps protocol V to severity and the translated S to severity_local.
    const login = { severity: 'FATAL', severity_local: 'FATALE', code }
    resolver.onError(first.generation, login)
    const next = await resolver.get()
    expect(next.generation).not.toBe(first.generation)
    resolver.onError(first.generation, login)
    expect(await resolver.get()).toBe(next)
  })
})

describe('password helper', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('handles spawn errors without stdio and clears the pending refresh', async () => {
    // Reproduce Node's EMFILE/ENFILE event ordering without exhausting the test process.
    const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
      import cp from 'node:child_process'
      import { syncBuiltinESMExports } from 'node:module'
      import { EventEmitter } from 'node:events'
      import assert from 'node:assert/strict'
      import { PasswordResolver } from './server/lib/password-command.ts'
      let calls = 0
      cp.spawn = () => {
        calls++
        const child = new EventEmitter()
        process.nextTick(() => child.emit('error', new Error('EMFILE CANARY')))
        return child
      }
      syncBuiltinESMExports()
      const resolver = new PasswordResolver({ id: 'fixture', argv: ['helper'], ttlMs: 0 })
      for (let i = 0; i < 2; i++) {
        await assert.rejects(resolver.get(), { message: 'Connection fixture: password command could not start' })
      }
      assert.equal(calls, 2)
    `], { encoding: 'utf8' })
    expect(child.status, child.stderr).toBe(0)
  })

  it.each(['child_process', 'net,child_*'])('blocks spawn logging with NODE_DEBUG=%s', mode => {
    const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `
      import assert from 'node:assert/strict'
      import { parsePasswordCommand, runPasswordCommand } from './server/lib/password-command.ts'
      delete process.env.NODE_DEBUG
      process.env.AWS_CONTAINER_AUTHORIZATION_TOKEN = 'TOKEN-CANARY'
      const argv = [process.execPath, '-e', 'console.log(1)', 'ARG-CANARY']
      assert.throws(() => parsePasswordCommand('prod', { password_command: argv }), /NODE_DEBUG/)
      await assert.rejects(runPasswordCommand({ id: 'prod', argv, ttlMs: 0 }), /NODE_DEBUG/)
    `], {
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, NODE_DEBUG: mode },
      encoding: 'utf8',
    })
    expect(child.status, child.stderr).toBe(0)
    expect(child.stderr).not.toContain('CANARY')
  })

  it('preserves literal arguments, EOF on stdin, spaces and Unicode', async () => {
    const args = ['two words', '$HOME', ';', '', 'x"y', 'a\\', '二']
    const output = await run(`
      if (require('fs').readFileSync(0).length) process.exit(1)
      console.log(JSON.stringify(process.argv.slice(1)))
    `, ...args)
    expect(JSON.parse(output)).toEqual(args)
    expect(await run('process.stdout.write("  pw  \\r\\n")')).toBe('  pw  ')
    expect(await run('process.stdout.write("x".repeat(65536))')).toHaveLength(65536)
  }, 20000)

  it('redacts arguments, both output streams and spawn errors', async () => {
    const attempts = [
      runPasswordCommand({ ...command, argv: ['missing-CANARY-program'] }),
      run('console.log("CANARY-out"); console.error("CANARY-err"); process.exitCode=1', 'CANARY-arg'),
      run('console.log("CANARY-out".repeat(7000))'),
    ]
    const results = await Promise.allSettled(attempts)
    expect(inspect(results, { depth: null })).not.toContain('CANARY')
    expect(results.map(r => r.status === 'rejected' && r.reason.message)).toEqual([
      'Connection prod: password command could not start',
      'Connection prod: password command exited unsuccessfully',
      'Connection prod: password command exceeded 64 KiB',
    ])
  }, 15000)

  it('forwards the four container settings without forwarding arbitrary secrets', async () => {
    const names = ['AWS_CONTAINER_CREDENTIALS_RELATIVE_URI', 'AWS_CONTAINER_CREDENTIALS_FULL_URI',
      'AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE', 'AWS_CONTAINER_AUTHORIZATION_TOKEN',
      'AWS_CONTAINER_OTHER', 'AWS_SECRET_ACCESS_KEY', 'AWS_ACCESS_KEY_ID', 'PGPASSWORD', 'NODE_OPTIONS', 'NODE_V8_COVERAGE', 'PGCONSOLE_HELPER_SPEC']
    for (const name of names) vi.stubEnv(name, 'canary')
    const result = await run('console.log(JSON.stringify(process.argv.slice(1).filter(k => process.env[k])))', ...names)
    expect(JSON.parse(result)).toEqual(names.slice(0, 4))
  })

  it.concurrent.for(['waiting', 'inherited pipe', 'overflow'])('cleans up descendants on %s', async (scenario, { expect }) => {
    const dir = mkdtempSync(join(tmpdir(), 'pgconsole-helper-'))
    const pidFile = join(dir, 'pid')
    const script = `
      const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 30000)'], {
        stdio: ['ignore', 'inherit', 'ignore']
      })
      require('fs').writeFileSync(process.argv[1], String(child.pid))
      if (process.argv[2] === 'inherited pipe') process.exit(0)
      if (process.argv[2] === 'overflow') process.stdout.write('x'.repeat(65537))
    `
    try {
      const argv = [process.execPath, '-e', script, pidFile, scenario]
      const result = runPasswordCommand({ ...command, argv }, process.platform === 'win32' ? 6000 : 1000)
      // On Windows the pipe can close when the wrapper exits. In that case the
      // launcher rejects the empty output and closes its job before the timeout.
      const earlyEof = process.platform === 'win32' && scenario === 'inherited pipe'
      const expected = earlyEof ? /timed out|produced invalid output/ : /timed out/
      await expect(result).rejects.toThrow(scenario === 'overflow' ? /64 KiB/ : expected)
      const pid = Number(readFileSync(pidFile, 'utf8'))
      expect(pid).toBeGreaterThan(1)
      await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow(), { timeout: 2000 })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 12000)

  it.concurrent.for(['""', '"a\\nb"', '"a\\r"', '"a\\0b"', '"a\\n\\n"', 'Buffer.from([0xff])'])('rejects invalid output %s', async (output, { expect }) => {
    await expect(run(`process.stdout.write(${output})`)).rejects.toThrow('invalid output')
  })
})
