import { readFileSync, realpathSync, statSync } from 'node:fs'
import paths from 'node:path'
import { parse, TomlError } from 'smol-toml'

type Table = Record<string, unknown>

export interface RawConfig {
  general?: Table
  branding?: Table
  deployments?: Table[]
  auth?: Table & { providers?: Table[] }
  ai?: Table & { providers?: Table[] }
  labels?: Table[]
  groups?: Table[]
  users?: Table[]
  connections?: Table[]
  agents?: Table[]
  iam?: Table[]
}

// A setting path identifies a scalar. Use object identity for array entries
// so diagnostics keep their local positions even when other files add entries.
export type ConfigSources = Map<string | object, string>

const sections = new Set(['general', 'general.banner', 'general.audit', 'branding', 'auth', 'ai'])
const lists = new Set(['deployments', 'labels', 'groups', 'users', 'connections', 'agents', 'iam', 'auth.providers', 'ai.providers'])

function table(value: unknown): value is Table {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date)
}

function parseDocument(content: string, file?: string): Table {
  try {
    return parse(content)
  } catch (error) {
    // The parser's message embeds the source line, which can contain secrets.
    const location = error instanceof TomlError ? ' at line ' + error.line + ', column ' + error.column : ''
    throw new Error((file ? file + ': ' : '') + 'Invalid TOML' + location)
  }
}

function rejectIncludes(value: unknown, message: string) {
  if (Array.isArray(value)) {
    for (const item of value) rejectIncludes(item, message)
  } else if (table(value)) {
    if (Object.hasOwn(value, 'include')) throw new Error(message)
    for (const item of Object.values(value)) rejectIncludes(item, message)
  }
}

export function parseInlineConfig(content: string): RawConfig {
  const parsed = parseDocument(content)
  rejectIncludes(parsed, 'PGCONSOLE_CONFIG cannot use include. Pass a file with --config instead.')
  return parsed
}

function inside(dir: string, path: string) {
  const rel = paths.relative(dir, path)
  return rel !== '..' && !rel.startsWith('..' + paths.sep) && !paths.isAbsolute(rel)
}

function readFile(path: string, label?: string) {
  try {
    if (label && !statSync(path).isFile()) throw new Error()
    return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
  } catch {
    if (!label) throw new Error('Could not read config file: ' + path + '\nSee https://www.pgconsole.com/docs/configuration/config')
    throw new Error(label + ': could not read a regular UTF-8 configuration file')
  }
}

function merge(target: Table, input: Table, file: string, sources: ConfigSources, parent = '') {
  for (const [key, value] of Object.entries(input)) {
    // Keep literal dotted TOML keys distinct from nested paths.
    const part = key.includes('.') ? JSON.stringify(key) : key
    const path = parent ? parent + '.' + part : part
    const previous = sources.get(path)
    if (lists.has(path)) {
      if (!Array.isArray(value) || !value.every(table)) {
        throw new Error(file + ': expected an array of tables [[' + path + ']]')
      }
      const entries = (target[key] as Table[] | undefined) ?? []
      // The auth router looks up a provider by type. Do not let one file
      // silently shadow a different file's provider of the same type.
      const authTypes = path === 'auth.providers' && new Map(entries.map(e => [e.type, sources.get(e)]))
      for (const [i, entry] of value.entries()) {
        const location = file + ' [[' + path + ']] entry ' + (i + 1)
        const first = authTypes && authTypes.get(entry.type)
        if (first) throw new Error(location + ': duplicate auth provider type (first defined in ' + first + ')')
        sources.set(entry, location)
        entries.push(entry)
      }
      target[key] = entries
    } else if (sections.has(path) && table(value) && (!previous || table(target[key]))) {
      const child: Table = (target[key] as Table | undefined) ?? Object.create(null)
      merge(child, value, file, sources, path)
      target[key] = child
    } else {
      if (previous) throw new Error('Duplicate setting "' + path + '" in ' + file + ' and ' + previous)
      target[key] = value
    }
    if (!previous) sources.set(path, file)
  }
}

export function readConfigFile(path: string): { parsed: RawConfig; sources: ConfigSources; dir: string } {
  const dir = paths.dirname(paths.resolve(path))
  const root = parseDocument(readFile(path), path)
  const include = root.include
  delete root.include
  rejectIncludes(root, path + ': declare include above the first table header.')
  const sources: ConfigSources = new Map()
  if (include === undefined) return { parsed: root, sources, dir }
  if (!Array.isArray(include)) throw new Error(path + ': include must be an array of relative file paths.')
  if (!include.length) return { parsed: root, sources, dir }

  const realDir = realpathSync.native(dir)
  const seen = new Map([[realpathSync.native(path), path]])
  const parsed: Table = Object.create(null)
  merge(parsed, root, path, sources)
  for (const [i, file] of include.entries()) {
    const label = path + ' include entry ' + (i + 1)
    if (typeof file !== 'string' || !file.trim() || /[\0\r\n*?]/.test(file) ||
        paths.win32.isAbsolute(file) || /^[a-z][a-z\d+.-]*:/i.test(file)) {
      throw new Error(label + ': expected an explicit relative file path.')
    }
    const candidate = paths.resolve(dir, file)
    const outside = label + ': ' + file + ' must stay inside the configuration directory.'
    if (!inside(dir, candidate)) throw new Error(outside)
    let resolved: string
    try {
      resolved = realpathSync.native(candidate)
    } catch {
      throw new Error(label + ': could not read ' + file)
    }
    if (!inside(realDir, resolved)) throw new Error(outside)
    const first = seen.get(resolved)
    if (first) throw new Error(label + ': ' + file + ' already loaded as ' + first)
    seen.set(resolved, file)

    const fragment = parseDocument(readFile(resolved, label + ' (' + file + ')'), file)
    rejectIncludes(fragment, file + ': nested include is not supported. List files directly in ' + path + '.')
    if (!Object.keys(fragment).length) throw new Error(file + ': included configuration is empty.')
    merge(parsed, fragment, file, sources)
  }

  // Check after merging so a table/scalar conflict still names both files.
  for (const path of sections) {
    const [parent, child] = path.split('.')
    const value = child ? (parsed[parent] as Table | undefined)?.[child] : parsed[parent]
    if (value !== undefined && !table(value)) {
      throw new Error(sources.get(path) + ': expected a table [' + path + ']')
    }
  }
  return { parsed, sources, dir }
}
