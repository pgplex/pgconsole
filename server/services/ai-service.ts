import { ConnectError, Code } from '@connectrpc/connect'
import type { ServiceImpl } from '@connectrpc/connect'
import { AIService } from '../../src/gen/ai_connect'
import { getAIProviders, getAIProviderById } from '../lib/config'
import { getConnectionDetails, withConnection } from '../lib/db'
import { getUserFromContext } from '../connect'
import { requireAnyPermission } from '../lib/iam'
import { generateWithVendor } from '../ai/vendors'
import { tryGetConnectionInfo, testAndCacheConnection } from '../lib/connection-cache'
import { getSchemaCache, invalidateSchemaCache, refreshSchemaCache } from '../lib/schema-cache'
import {
  TEXT_TO_SQL,
  EXPLAIN_SQL,
  FIX_SQL,
  REWRITE_SQL,
  ASSESS_RISK,
} from '../ai/prompts'

// Helper: Remove markdown code blocks from SQL
function cleanSQLResponse(sql: string): string {
  return sql
    .replace(/^```sql\s*/i, '')  // Remove opening ```sql with any whitespace
    .replace(/^```\s*/, '')       // Remove opening ``` with any whitespace
    .replace(/\s*```\s*$/g, '')   // Remove closing ``` with any surrounding whitespace
    .trim()
}

async function schemaContext(
  req: { connectionId: string; schemas: string[]; database?: string; sessionId?: string },
  details: ReturnType<typeof getConnectionDetails>,
  mode: 'selected' | 'refresh' | 'risk' = 'selected',
) {
  const { connectionId, schemas } = req
  const version = tryGetConnectionInfo(connectionId).version
    ?? await withConnection(details, client => testAndCacheConnection(client, connectionId))
  // An empty cache key represents all schemas for refresh and risk assessment.
  // An empty user selection must never read or populate that cache entry.
  if (req.sessionId || (mode === 'selected' && !schemas.length)) return { version, schema: '' }

  if (mode === 'refresh') invalidateSchemaCache(connectionId, details.database)
  const cached = getSchemaCache(connectionId, details.database, schemas)
  const info = cached || await refreshSchemaCache(connectionId, details, schemas, version)
  return { version, schema: info.formatted }
}

interface ParsedRiskAssessment {
  overallRisk: string
  findings: Array<{ severity: string; category: string; description: string }>
  dependencyGraph: string
}

function parseRiskAssessment(response: string): ParsedRiskAssessment {
  // Extract mermaid code block if present
  let dependencyGraph = ''
  const mermaidMatch = response.match(/```mermaid\n([\s\S]*?)```/)
  if (mermaidMatch) {
    dependencyGraph = mermaidMatch[1].trim()
    // Strip the mermaid block so it doesn't end up in finding descriptions
    response = response.replace(/```mermaid\n[\s\S]*?```/, '').trim()
  }

  const lines = response.trim().split('\n')

  // Extract overall risk from first line
  const firstLine = lines[0].trim().toUpperCase()
  const overallRisk = firstLine.match(/\b(HIGH|MODERATE|LOW)\b/)?.[1] || 'MODERATE'

  // Parse findings by finding ### headers
  const findings: Array<{ severity: string; category: string; description: string }> = []
  let currentFinding: { severity: string; category: string; description: string } | null = null

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    const headerMatch = line.match(/^###\s*\[(HIGH|MODERATE|LOW)\]\s*(.+)$/i)

    if (headerMatch) {
      // Save previous finding if exists
      if (currentFinding) {
        findings.push(currentFinding)
      }
      // Start new finding
      currentFinding = {
        severity: headerMatch[1].toLowerCase(),
        category: headerMatch[2].trim(),
        description: ''
      }
    } else if (currentFinding && line.trim()) {
      // Accumulate description lines
      currentFinding.description += (currentFinding.description ? '\n' : '') + line
    }
  }

  // Save last finding
  if (currentFinding) {
    findings.push(currentFinding)
  }

  // If no findings parsed, create a default one
  if (findings.length === 0) {
    findings.push({
      severity: overallRisk.toLowerCase(),
      category: 'Assessment Result',
      description: response.substring(firstLine.length).trim() || 'Risk assessment completed.'
    })
  }

  return { overallRisk: overallRisk.toLowerCase(), findings, dependencyGraph }
}

export const aiServiceHandlers: ServiceImpl<typeof AIService> = {
  async listAIProviders() {
    const providers = getAIProviders()
    return {
      providers: providers.map((p) => ({
        id: p.id,
        name: p.name ?? p.id,
        vendor: p.vendor,
        model: p.model,
      })),
    }
  },

  async generateSQL(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }
    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    if (!req.providerId) {
      throw new ConnectError('provider_id is required', Code.InvalidArgument)
    }
    if (!req.prompt?.trim()) {
      throw new ConnectError('prompt is required', Code.InvalidArgument)
    }

    const provider = getAIProviderById(req.providerId)
    if (!provider) {
      throw new ConnectError(`AI provider not found: ${req.providerId}`, Code.NotFound)
    }

    try {
      // Skip expensive schema fetch on subsequent messages - session already has context
      const { schema, version } = await schemaContext(req, details)

      const systemPrompt = req.sessionId
        ? null
        : TEXT_TO_SQL.system(schema, version)

      const result = await generateWithVendor(
        provider.vendor,
        provider.api_key,
        provider.model,
        systemPrompt,
        TEXT_TO_SQL.user({ prompt: req.prompt }),
        req.sessionId || '',
        provider.base_url
      )

      return { sql: cleanSQLResponse(result.sql), error: '', sessionId: result.sessionId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate SQL'
      return { sql: '', error: message, sessionId: '' }
    }
  },

  async explainSQL(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }
    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    if (!req.providerId) {
      throw new ConnectError('provider_id is required', Code.InvalidArgument)
    }
    if (!req.sql?.trim()) {
      throw new ConnectError('sql is required', Code.InvalidArgument)
    }

    const provider = getAIProviderById(req.providerId)
    if (!provider) {
      throw new ConnectError(`AI provider not found: ${req.providerId}`, Code.NotFound)
    }

    try {
      // Skip expensive schema fetch on subsequent messages - session already has context
      const { schema, version } = await schemaContext(req, details)

      const systemPrompt = req.sessionId
        ? null
        : EXPLAIN_SQL.system(schema, version)

      // For initial request, use the template
      // For follow-up questions (when sessionId exists), pass the message as-is
      const userPrompt = req.sessionId
        ? req.sql
        : EXPLAIN_SQL.user({ sql: req.sql })

      const result = await generateWithVendor(
        provider.vendor,
        provider.api_key,
        provider.model,
        systemPrompt,
        userPrompt,
        req.sessionId || '',
        provider.base_url
      )

      return { explanation: result.sql, error: '', sessionId: result.sessionId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to explain SQL'
      return { explanation: '', error: message, sessionId: '' }
    }
  },

  async fixSQL(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }
    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    if (!req.providerId) {
      throw new ConnectError('provider_id is required', Code.InvalidArgument)
    }
    if (!req.sql?.trim()) {
      throw new ConnectError('sql is required', Code.InvalidArgument)
    }
    if (!req.errorMessage?.trim()) {
      throw new ConnectError('error_message is required', Code.InvalidArgument)
    }

    const provider = getAIProviderById(req.providerId)
    if (!provider) {
      throw new ConnectError(`AI provider not found: ${req.providerId}`, Code.NotFound)
    }

    try {
      const { schema, version } = await schemaContext(req, details)

      const systemPrompt = FIX_SQL.system(schema, version)
      const userPrompt = FIX_SQL.user({ sql: req.sql, errorMessage: req.errorMessage })

      const result = await generateWithVendor(
        provider.vendor,
        provider.api_key,
        provider.model,
        systemPrompt,
        userPrompt,
        '',
        provider.base_url
      )

      return { sql: cleanSQLResponse(result.sql), error: '' }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fix SQL'
      return { sql: '', error: message }
    }
  },

  async rewriteSQL(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }
    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    if (!req.providerId) {
      throw new ConnectError('provider_id is required', Code.InvalidArgument)
    }
    if (!req.sql?.trim()) {
      throw new ConnectError('sql is required', Code.InvalidArgument)
    }

    const provider = getAIProviderById(req.providerId)
    if (!provider) {
      throw new ConnectError(`AI provider not found: ${req.providerId}`, Code.NotFound)
    }

    try {
      const { schema, version } = await schemaContext(req, details)

      const systemPrompt = REWRITE_SQL.system(schema, version)
      const userPrompt = REWRITE_SQL.user({ sql: req.sql })

      const result = await generateWithVendor(
        provider.vendor,
        provider.api_key,
        provider.model,
        systemPrompt,
        userPrompt,
        '',
        provider.base_url
      )

      return { sql: cleanSQLResponse(result.sql), error: '' }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to rewrite SQL'
      return { sql: '', error: message }
    }
  },

  async refreshSchemaCache(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }

    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    try {
      await schemaContext(req, details, 'refresh')
      return { success: true, error: '' }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to refresh schema cache'
      return { success: false, error: message }
    }
  },

  async assessChangeRisk(req, context) {
    if (!req.connectionId) {
      throw new ConnectError('connection_id is required', Code.InvalidArgument)
    }
    requireAnyPermission(await getUserFromContext(context.values), req.connectionId)
    const details = getConnectionDetails(req)
    if (!req.providerId) {
      throw new ConnectError('provider_id is required', Code.InvalidArgument)
    }
    if (!req.sqlStatements || req.sqlStatements.length === 0) {
      throw new ConnectError('sql_statements is required', Code.InvalidArgument)
    }

    const provider = getAIProviderById(req.providerId)
    if (!provider) {
      throw new ConnectError(`AI provider not found: ${req.providerId}`, Code.NotFound)
    }

    try {
      const { schema } = await schemaContext(req, details, 'risk')

      const systemPrompt = ASSESS_RISK.system(schema)
      const userPrompt = ASSESS_RISK.user({ sqlStatements: req.sqlStatements.join('\n\n') })

      const result = await generateWithVendor(
        provider.vendor,
        provider.api_key,
        provider.model,
        systemPrompt,
        userPrompt,
        '',
        provider.base_url
      )

      // Note: result.sql contains the assessment text, not SQL
      const parsed = parseRiskAssessment(result.sql)

      return {
        overallRisk: parsed.overallRisk,
        findings: parsed.findings,
        error: '',
        dependencyGraph: parsed.dependencyGraph,
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to assess change risk'
      return { overallRisk: '', findings: [], error: message, dependencyGraph: '' }
    }
  },
}
