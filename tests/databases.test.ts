import { describe, expect, it } from 'vitest'
import { getConnections, loadConfigFromString } from '../server/lib/config'
import { getConnectionDetails, isMultiDatabase, listDatabases } from '../server/lib/db'
import { testAllConnections } from '../server/lib/test-connections'
import { databaseKey } from '../src/lib/database-target'
import { buildEditorUrl } from '../src/lib/url'
import { schemaStore } from '../src/lib/schema-store'

const connectionId = 'production'

async function configure(fields: string) {
  await loadConfigFromString(`
[[connections]]
id = "production"
name = "Production"
host = "example.invalid"
username = "app"
lazy = true
${fields}
`)
  return getConnections()[0]
}

describe('database scope', () => {
  it.each([
    ['databases = ["app"]', 'app', false],
    ['databases = ["billing", "app"]', 'billing', true],
    ['databases = ["billing", "app"]\ndefault_database = "app"', 'app', true],
    ['databases = ["*"]', 'postgres', true],
    ['databases = ["*"]\ndefault_database = "billing"', 'billing', true],
  ] as const)('resolves %s', async (fields, database, multi) => {
    const connection = await configure(fields)
    expect(getConnectionDetails({ connectionId }).database).toBe(database)
    expect(isMultiDatabase(connection)).toBe(multi)
  })

  it.each([
    '', 'databases = []', 'databases = "app"', 'databases = [""]',
    'databases = ["app", 1]', 'databases = ["a", "a"]', 'databases = ["a", "*"]',
    'databases = ["a"]\ndefault_database = "A"',
    'databases = ["*"]\ndefault_database = ""',
    'databases = ["*"]\ndefault_database = "*"',
    'databases = ["*"]\ndefault_database = 1',
  ])('rejects invalid configuration %s', async fields => {
    await expect(configure(fields)).rejects.toThrow(/Connection production/)
  })

  it('explains migration even when both fields are present', async () => {
    for (const extra of ['', '\ndatabases = ["*"]']) {
      await expect(configure('database = "app"' + extra)).rejects.toThrow(/replace database .* with databases/)
    }
  })

  it('lists only configured names in order and checks exact membership before I/O', async () => {
    await configure('databases = ["z", "Tenant & 二"]')
    expect(await listDatabases(connectionId)).toEqual(['z', 'Tenant & 二'])
    expect(getConnectionDetails({ connectionId, database: 'Tenant & 二' }).database).toBe('Tenant & 二')
    for (const database of ['Z', 'postgres', 'Tenant & 二 ']) {
      expect(() => getConnectionDetails({ connectionId, database })).toThrow(/not allowed/)
    }
  })

  it('keeps wildcard discovery lazy and distinguishes omission from invalid requests', async () => {
    await configure('databases = ["*"]')
    await testAllConnections()
    expect(getConnectionDetails({ connectionId, database: 'another' }).database).toBe('another')
    for (const database of ['', '*', 'a\0b']) {
      expect(() => getConnectionDetails({ connectionId, database })).toThrow(/Invalid database/)
    }
  })
})

describe('database workspaces', () => {
  it('round trips names and avoids collisions between connections and databases', () => {
    const target = { connectionId: 'a/b', database: 'Tenant & 二+#' }
    const url = new URL(buildEditorUrl(target), 'http://localhost')
    expect(Object.fromEntries(url.searchParams)).toEqual(target)
    expect(databaseKey(target)).not.toBe(databaseKey({ connectionId: 'a', database: 'b/Tenant & 二+#' }))
  })

  it('clears autocomplete when switching databases within one connection', () => {
    schemaStore.setTarget({ connectionId, database: 'first' })
    schemaStore.setSelectedSchema('public')
    schemaStore.setSelectedTable({ schema: 'public', name: 'orders' })
    schemaStore.setTables('public', [{ name: 'orders', type: 'table' }])
    schemaStore.setColumns('public', 'orders', [{ name: 'first_id', type: 'int', nullable: false }])
    schemaStore.setTarget({ connectionId, database: 'second' })
    expect(schemaStore.getTables()).toEqual([])
    expect(schemaStore.getSelectedSchema()).toBeNull()
    expect(schemaStore.getSelectedTable()).toBeNull()
    expect(schemaStore.getColumns('public', 'orders')).toBeNull()
  })
})
