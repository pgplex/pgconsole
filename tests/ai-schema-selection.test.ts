import { createPromiseClient, createRouterTransport } from '@connectrpc/connect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AIService } from '../src/gen/ai_connect'
import { aiServiceHandlers } from '../server/services/ai-service'
import { generateWithVendor } from '../server/ai/vendors'
import { loadConfigFromString } from '../server/lib/config'
import { setConnectionVersion } from '../server/lib/connection-cache'
import { getSchemaCache, refreshSchemaCache } from '../server/lib/schema-cache'

vi.mock('../server/connect', () => ({ getUserFromContext: () => ({ email: 'guest' }) }))
vi.mock('../server/ai/vendors', () => ({ generateWithVendor: vi.fn() }))
vi.mock('../server/lib/schema-cache', () => ({
  getSchemaCache: vi.fn(),
  refreshSchemaCache: vi.fn(),
  invalidateSchemaCache: vi.fn(),
}))

const client = createPromiseClient(AIService, createRouterTransport(router => {
  router.service(AIService, aiServiceHandlers)
}))
const target = { connectionId: 'local', providerId: 'test' }

describe('AI schema selection', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await loadConfigFromString(`
      [[connections]]
      id = "local"
      name = "Local"
      host = "localhost"
      username = "postgres"
      databases = ["store"]

      [[ai.providers]]
      id = "test"
      vendor = "openai"
      model = "test"
      api_key = "unused"
    `)
    setConnectionVersion('local', '17')
    vi.mocked(generateWithVendor).mockResolvedValue({ sql: 'SELECT 1', sessionId: 'session' })
    vi.mocked(getSchemaCache).mockReturnValue({ formatted: 'private.payroll', lastUpdated: 1 })
  })

  it('omits metadata for empty or omitted selections, even with a warm all-schema cache', async () => {
    await client.generateSQL({ ...target, schemas: [], prompt: 'Return one' })
    await client.explainSQL({ ...target, sql: 'SELECT 1' })
    await client.fixSQL({ ...target, sql: 'SELECT', errorMessage: 'syntax error' })
    await client.rewriteSQL({ ...target, sql: 'SELECT 1' })
    expect(getSchemaCache).not.toHaveBeenCalled()
    expect(refreshSchemaCache).not.toHaveBeenCalled()
    expect(generateWithVendor).toHaveBeenCalledTimes(4)
    for (const call of vi.mocked(generateWithVendor).mock.calls) {
      expect(call[3]).not.toContain('private.payroll')
    }
  })

  it('loads exactly the requested schemas for a new chat', async () => {
    vi.mocked(getSchemaCache).mockReturnValue(undefined)
    vi.mocked(refreshSchemaCache).mockResolvedValue({ formatted: 'shop.orders', lastUpdated: 1 })
    await client.generateSQL({ ...target, schemas: ['shop'], prompt: 'List orders' })
    expect(getSchemaCache).toHaveBeenCalledWith('local', 'store', ['shop'])
    expect(refreshSchemaCache).toHaveBeenCalledWith('local', expect.anything(), ['shop'], '17')
    expect(vi.mocked(generateWithVendor).mock.calls[0][3]).toContain('shop.orders')
  })

  it('preserves the all-schema default for risk assessment and explicit refresh', async () => {
    await client.assessChangeRisk({ ...target, sqlStatements: ['DELETE FROM payroll'] })
    expect(vi.mocked(generateWithVendor).mock.calls[0][3]).toContain('private.payroll')
    vi.mocked(getSchemaCache).mockReturnValue(undefined)
    vi.mocked(refreshSchemaCache).mockResolvedValue({ formatted: 'private.payroll', lastUpdated: 2 })
    expect((await client.refreshSchemaCache({ connectionId: 'local' })).success).toBe(true)
    expect(refreshSchemaCache).toHaveBeenCalledWith('local', expect.anything(), [], '17')
  })
})
