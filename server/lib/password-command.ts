import { spawn, type ChildProcessByStdio } from 'node:child_process'
import type { Readable } from 'node:stream'
import { debuglog } from 'node:util'
import { spawnWindowsHelper } from './password-command-windows'

// Node logs argv and the child environment before spawn when this category is enabled.
// Use Node's own startup setting, including wildcards, even if process.env changes later.
const spawnDiagnostics = debuglog('child_process')

export interface PasswordCommand {
  id: string
  argv: string[]
  ttlMs: number
}

export function parsePasswordCommand(id: string, config: Record<string, unknown>): PasswordCommand | undefined {
  const { password_command: argv, password_cache_ttl: ttl } = config
  if (argv === undefined) {
    if (ttl !== undefined) throw new Error(`Connection ${id}: password_cache_ttl requires password_command`)
    return
  }
  if (spawnDiagnostics.enabled) {
    throw new Error(`Connection ${id}: disable NODE_DEBUG child_process logging to use password_command`)
  }
  if (config.password !== undefined) {
    throw new Error(`Connection ${id}: password and password_command are mutually exclusive`)
  }
  if (!Array.isArray(argv) || !argv.length || argv.some(a => typeof a !== 'string' || a.includes('\0')) || !argv[0].trim()) {
    throw new Error(`Connection ${id}: password_command requires an executable and optional string arguments`)
  }

  if (ttl === undefined) return { id, argv, ttlMs: 0 }
  const units: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000 }
  const match = typeof ttl === 'string' && /^(\d+)([smh])$/.exec(ttl)
  const ttlMs = match ? Number(match[1]) * units[match[2]] : NaN
  if (!Number.isSafeInteger(ttlMs)) {
    throw new Error(`Connection ${id}: password_cache_ttl must be a whole number followed by s, m or h`)
  }
  return { id, argv, ttlMs }
}

const allowedEnv = [
  'PATH', 'HOME', 'LANG', 'TMPDIR', 'SystemRoot', 'USERPROFILE', 'TEMP',
  'GOOGLE_APPLICATION_CREDENTIALS', 'CLOUDSDK_CONFIG',
  'AWS_PROFILE', 'AWS_CONFIG_FILE', 'AWS_SHARED_CREDENTIALS_FILE',
  'AWS_ROLE_ARN', 'AWS_ROLE_SESSION_NAME', 'AWS_WEB_IDENTITY_TOKEN_FILE',
  'AWS_CONTAINER_CREDENTIALS_RELATIVE_URI', 'AWS_CONTAINER_CREDENTIALS_FULL_URI',
  'AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE', 'AWS_CONTAINER_AUTHORIZATION_TOKEN',
]

function helperEnvironment() {
  const env: NodeJS.ProcessEnv = Object.create(null)
  for (const name of allowedEnv) {
    const value = process.env[name]
    if (value !== undefined) env[name] = value
  }
  // Node copies this parent value into even an explicit env unless the key is present.
  env.NODE_V8_COVERAGE = undefined
  return env
}

function parseOutput(bytes: Buffer): string | undefined {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return
  }
  const password = text.replace(/\r?\n$/, '')
  if (password && !password.includes('\0') && !/[\r\n]/.test(password)) return password
}

type Helper = ChildProcessByStdio<null, Readable, null> | ReturnType<typeof spawnWindowsHelper>

function stopHelper(child: Helper) {
  // The group can outlive its leader when a grandchild inherits stdout.
  try {
    if (process.platform === 'win32') child.kill('SIGKILL')
    else if (child.pid && child.pid > 1) process.kill(-child.pid, 'SIGKILL')
  } catch {
    // The process group may already have exited.
  }
  child.stdout?.destroy()
}

export function runPasswordCommand({ id, argv }: PasswordCommand, timeoutMs = 10_000): Promise<string> {
  return new Promise((resolve, reject) => {
    // Never forward spawn errors: even the message can include arguments or paths.
    const failure = (reason: string) => new Error(`Connection ${id}: password command ${reason}`)
    let child: Helper
    try {
      if (spawnDiagnostics.enabled) return reject(failure('requires disabling NODE_DEBUG child_process logging'))
      const env = helperEnvironment()
      child = process.platform === 'win32'
        ? spawnWindowsHelper(argv, env)
        : spawn(argv[0], argv.slice(1), { env, shell: false, detached: true, stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
      reject(failure('could not start'))
      return
    }

    let done = false
    let size = 0
    const chunks: Buffer[] = []
    const timer = setTimeout(() => fail('timed out'), timeoutMs)
    function fail(reason: string) {
      if (done) return
      done = true
      clearTimeout(timer)
      chunks.length = 0
      stopHelper(child)
      reject(failure(reason))
    }

    child.on('error', () => fail('could not start'))
    // EMFILE/ENFILE can leave pipes unset and emit 'error' on the next tick.
    if (!child.stdout) return fail('could not start')
    child.stdout.on('error', () => fail('could not read output'))
    child.stdout.on('data', (chunk: Buffer) => {
      if (done) return
      size += chunk.length
      if (size > 64 * 1024) return fail('exceeded 64 KiB')
      chunks.push(chunk)
    })
    // Wait for both exit and EOF. A wrapper can exit before its output pipe closes.
    child.once('close', code => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (process.platform === 'win32' && code === 2) return reject(failure('could not start'))
      if (code !== 0) return reject(failure('exited unsuccessfully'))
      const password = parseOutput(Buffer.concat(chunks))
      if (password === undefined) return reject(failure('produced invalid output'))
      resolve(password)
    })
  })
}

interface Credential {
  password: string
  generation: number
}

export class PasswordResolver {
  private cached?: Credential
  private cachedAt = 0
  private pending?: Promise<Credential>
  private generation = 0
  private readonly command: PasswordCommand
  private readonly run: typeof runPasswordCommand
  private readonly now: () => number

  constructor(command: PasswordCommand, run = runPasswordCommand, now = () => performance.now()) {
    this.command = command
    this.run = run
    this.now = now
  }

  get(): Promise<Credential> {
    if (this.cached && this.now() - this.cachedAt < this.command.ttlMs) return Promise.resolve(this.cached)
    if (this.pending) return this.pending
    this.cached = undefined
    this.pending = this.run(this.command).then(password => {
      const credential = { password, generation: ++this.generation }
      if (this.command.ttlMs > 0) {
        this.cachedAt = this.now()
        this.cached = credential
      }
      return credential
    }).finally(() => { this.pending = undefined })
    return this.pending
  }

  onError(generation: number, error: unknown) {
    // PAM can return 28000. User SQL can raise a class-28 ERROR, but not FATAL.
    if (this.cached?.generation !== generation || !error || typeof error !== 'object') return
    if ('severity' in error && error.severity === 'FATAL' &&
        'code' in error && typeof error.code === 'string' && /^28[A-Z0-9]{3}$/.test(error.code)) {
      this.cached = undefined
    }
  }
}

// Each parsed command belongs to exactly one config entry, even across reloads.
const resolvers = new WeakMap<PasswordCommand, PasswordResolver>()

export function passwordResolver(command: PasswordCommand) {
  let resolver = resolvers.get(command)
  if (!resolver) {
    resolver = new PasswordResolver(command)
    resolvers.set(command, resolver)
  }
  return resolver
}
