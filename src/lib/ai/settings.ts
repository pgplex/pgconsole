import { databaseKey, type DatabaseTarget } from '../database-target'

const AI_STORAGE_KEY = 'pgconsole-ai'

export type SchemaMode = 'current' | 'all' | 'custom'

interface AISettings {
  provider: string
  schemaMode: SchemaMode
  customSchemas: string[]
}

type Settings = Record<string, AISettings>

function readSettings(): Settings {
  try {
    return JSON.parse(localStorage.getItem(AI_STORAGE_KEY) ?? '{}')?.byConnection ?? {}
  } catch {
    return {}
  }
}

function writeSettings(byConnection: Settings) {
  try {
    localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({ byConnection }))
  } catch {
    // Ignore storage errors
  }
}

export function migrateAISettings(connections: { id: string; database: string }[]) {
  const settings = readSettings()
  let changed = false
  for (const { id, database } of connections) {
    if (!Object.hasOwn(settings, id)) continue
    const key = databaseKey({ connectionId: id, database })
    settings[key] ??= settings[id]
    delete settings[id]
    changed = true
  }
  if (changed) writeSettings(settings)
}

export function getAISettings(target: DatabaseTarget): AISettings | undefined {
  return readSettings()[databaseKey(target)]
}

export function saveAISettings(target: DatabaseTarget, preferences: AISettings) {
  writeSettings({ ...readSettings(), [databaseKey(target)]: preferences })
}
