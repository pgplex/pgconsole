import { parseInlineConfig, readConfigFile, type ConfigSources, type RawConfig } from './config-files'
import type { Vendor } from '../ai/vendors'
import { parsePasswordCommand, type PasswordCommand } from './password-command'

export interface LabelConfig {
  id: string
  name: string
  color: string
}

export interface ConnectionConfig {
  id: string
  name: string
  host: string
  port: number
  databases: string[] | '*'
  default_database: string
  username: string
  password?: string
  password_command?: PasswordCommand
  ssl_mode?: SslMode
  ssl_ca?: string
  ssl_cert?: string
  ssl_key?: string
  color?: string
  labels?: string[]
  lock_timeout?: string
  statement_timeout?: string
  lazy?: boolean
}

export interface UserConfig {
  email: string
  password?: string
  owner: boolean
}

export interface AuthProviderConfig {
  type: 'google' | 'keycloak' | 'okta' | 'oidc'
  client_id: string
  client_secret: string
  issuer_url?: string  // required for keycloak, okta and oidc
  name?: string  // display name on the sign-in button (oidc only)
  token_auth_method?: 'client_secret_basic' | 'client_secret_post'  // oidc only; inferred from discovery when omitted
}

export interface AuthConfig {
  jwt_secret: string
  signin_expiry?: string // e.g. "7d", "24h", "2w" (default: "7d")
  providers: AuthProviderConfig[]
}

export interface AIProviderConfig {
  id: string
  name?: string
  vendor: Vendor
  model: string
  api_key?: string  // Optional for openai-compatible (keyless local providers); required otherwise
  base_url?: string  // Required for openai-compatible; ignored otherwise
}

export interface AIConfig {
  providers: AIProviderConfig[]
}

// A non-human principal that authenticates to the MCP server with a bearer token.
// - Pure agent (no on_behalf_of): a standalone service account; authorized by
//   [[iam]] rules whose members include `agent:<id>`.
// - Delegated agent (on_behalf_of set): acts for a user, inheriting that user's
//   permissions narrowed by the optional `permissions`/`connections` caps.
export interface AgentConfig {
  id: string
  name: string
  token: string
  onBehalfOf?: string        // user email; presence makes the agent delegated
  permissions?: Permission[] // cap, intersected with the user's grant (delegated only)
  connections?: string[]     // cap, connection IDs the agent may touch (delegated only)
}

export interface BannerConfig {
  text: string
  link?: string
  color?: string
}

export interface BrandingConfig {
  logo?: string
  logo_link?: string
}

export interface DeploymentConfig {
  name: string
  url: string
  color?: string
}

export interface AuditConfig {
  retentionDays?: number
}

export interface GroupConfig {
  id: string
  name: string
  members: string[]
}

export type Permission = 'read' | 'write' | 'ddl' | 'admin' | 'explain' | 'execute' | 'export'

export interface IAMRule {
  connection: string  // connection ID or "*" for wildcard
  permissions: Permission[]
  members: string[]   // "user:xxx", "group:xxx", or "*"
}

interface Config {
  external_url?: string
  banner?: BannerConfig
  branding?: BrandingConfig
  deployments?: DeploymentConfig[]
  audit?: AuditConfig
  users: UserConfig[]
  groups: GroupConfig[]
  labels: LabelConfig[]
  connections: ConnectionConfig[]
  auth?: AuthConfig
  ai?: AIConfig
  agents: AgentConfig[]
  iam: IAMRule[]
}

const validSslModes = ['disable', 'prefer', 'require', 'verify-full'] as const
type SslMode = typeof validSslModes[number]
const VALID_PERMISSIONS: Permission[] = ['read', 'write', 'ddl', 'admin', 'explain', 'execute', 'export']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Reserved [[iam]] member prefixes. Group members are bare emails, so any of these is a mistake.
const IAM_MEMBER_PREFIX_RE = /^(user|group|agent):/i

// Validate an array of permission strings, expanding '*' to the full set. `label` prefixes errors.
function parsePermissionList(raw: unknown, label: string): Permission[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(`${label} must be a non-empty array`)
  }
  const permissions: Permission[] = []
  for (const perm of raw) {
    if (perm === '*') {
      permissions.push(...VALID_PERMISSIONS)
    } else if (typeof perm !== 'string' || !VALID_PERMISSIONS.includes(perm as Permission)) {
      throw new Error(`${label} has invalid permission: ${perm}. Must be one of: ${VALID_PERMISSIONS.join(', ')}, *`)
    } else {
      permissions.push(perm as Permission)
    }
  }
  return permissions
}

const DEFAULT_CONFIG: Config = { users: [], groups: [], labels: [], connections: [], auth: undefined, ai: undefined, agents: [], banner: undefined, branding: undefined, audit: undefined, iam: [] }

let loadedConfig: Config = { ...DEFAULT_CONFIG }
let demoMode = false

function isValidHexColor(color: string): boolean {
  return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color)
}

// Validate that `value` is a parseable http(s) URL. `field` prefixes the error message.
function validateHttpUrl(value: string, field: string): URL {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${field} is not a valid URL`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${field} must use http or https`)
  }
  return parsed
}

export async function loadConfig(configPath: string): Promise<void> {
  const { parsed, sources } = readConfigFile(configPath)
  applyConfig(parsed, sources)
}

export async function loadConfigFromString(content: string): Promise<void> {
  applyConfig(parseInlineConfig(content))
}

// Keep diagnostics local to this load. Only publish the validated configuration.
function applyConfig(parsed: RawConfig, sources?: ConfigSources) {
  let location: string | undefined
  try {
    loadedConfig = validateConfig(parsed, key => location = sources?.get(key))
    demoMode = false
  } catch (error) {
    if (location && error instanceof Error) throw new Error(location + ': ' + error.message)
    throw error
  }
}

function validateConfig(parsed: RawConfig, at: (key: object | string) => string | undefined): Config {
  function unique(seen: Map<string, string | undefined>, key: string, source: string | undefined, message: string) {
    const first = seen.get(key)
    if (seen.has(key)) throw new Error(first ? message + ' (first defined in ' + first + ')' : message)
    seen.set(key, source)
  }

  // Parse [general] section
  let external_url: string | undefined = undefined
  let banner: BannerConfig | undefined = undefined
  let audit: AuditConfig | undefined = undefined
  if (parsed.general) {
    const g = parsed.general
    if (g.external_url !== undefined) {
      at('general.external_url')
      if (typeof g.external_url !== 'string') {
        throw new Error('general.external_url must be a string')
      }
      // Remove trailing slash for consistency
      external_url = g.external_url.replace(/\/+$/, '')
      // Basic URL validation
      try {
        new URL(external_url)
      } catch {
        throw new Error('general.external_url is not a valid URL')
      }
    }

    // Parse [general.banner] section
    const rawBanner = g.banner as Record<string, unknown> | undefined
    if (rawBanner) {
      const text = rawBanner.text
      if (text && typeof text === 'string' && text.trim()) {
        const bannerConfig: BannerConfig = { text: text.trim() }

        // Validate and set link if provided
        if (rawBanner.link !== undefined) {
          at('general.banner.link')
          if (typeof rawBanner.link !== 'string') {
            throw new Error('general.banner.link must be a string')
          }
          try {
            new URL(rawBanner.link)
          } catch {
            throw new Error('general.banner.link is not a valid URL')
          }
          bannerConfig.link = rawBanner.link
        }

        // Validate and set color if provided
        if (rawBanner.color !== undefined) {
          at('general.banner.color')
          if (typeof rawBanner.color !== 'string') {
            throw new Error('general.banner.color must be a string')
          }
          if (!isValidHexColor(rawBanner.color)) {
            throw new Error(`general.banner.color is not a valid hex color: ${rawBanner.color}`)
          }
          bannerConfig.color = rawBanner.color
        }

        banner = bannerConfig
      }
    }

    // Parse [general.audit] section
    const rawAudit = g.audit as Record<string, unknown> | undefined
    if (rawAudit) {
      const auditConfig: AuditConfig = {}
      if (rawAudit.retention_days !== undefined) {
        at('general.audit.retention_days')
        if (typeof rawAudit.retention_days !== 'number' || !Number.isInteger(rawAudit.retention_days) || rawAudit.retention_days <= 0) {
          throw new Error('general.audit.retention_days must be a positive integer')
        }
        auditConfig.retentionDays = rawAudit.retention_days
      }
      if (auditConfig.retentionDays !== undefined) {
        audit = auditConfig
      }
    }
  }

  // Parse [branding] section
  let branding: BrandingConfig | undefined = undefined
  if (parsed.branding) {
    const b = parsed.branding
    const brandingConfig: BrandingConfig = {}

    if (b.logo !== undefined) {
      at('branding.logo')
      if (typeof b.logo !== 'string') {
        throw new Error('branding.logo must be a string')
      }
      try {
        new URL(b.logo)
      } catch {
        throw new Error('branding.logo is not a valid URL')
      }
      brandingConfig.logo = b.logo
    }

    if (b.logo_link !== undefined) {
      at('branding.logo_link')
      if (typeof b.logo_link !== 'string') {
        throw new Error('branding.logo_link must be a string')
      }
      const logoLink = b.logo_link.trim()
      if (logoLink.startsWith('/')) {
        brandingConfig.logo_link = logoLink
      } else {
        validateHttpUrl(logoLink, 'branding.logo_link')
        brandingConfig.logo_link = logoLink
      }
    }

    if (brandingConfig.logo) {
      branding = brandingConfig
    }
  }

  // Match the browser's location.origin, including non-default ports.
  if (parsed.deployments !== undefined && !Array.isArray(parsed.deployments)) {
    throw new Error('Expected an array of tables [[deployments]]')
  }
  const seenDeploymentOrigins = new Map<string, string | undefined>()
  const seenDeploymentNames = new Map<string, string | undefined>()
  const deployments = parsed.deployments?.map((entry, i) => {
    const source = at(entry)
    const field = source ? 'Deployment' : `Deployment ${i + 1}`
    if (typeof entry.name !== 'string' || !entry.name.trim()) {
      throw new Error(`${field} requires a non-empty name`)
    }
    const name = entry.name.trim()
    if (typeof entry.url !== 'string' || !/^https?:\/\/[^\s/@?#\\]+\/?$/i.test(entry.url.trim())) {
      throw new Error(`${field} url must be an HTTP or HTTPS origin, such as https://prod.example.com`)
    }
    const { origin } = validateHttpUrl(entry.url.trim(), `${field} url`)
    if (entry.color !== undefined && (typeof entry.color !== 'string' || !isValidHexColor(entry.color.trim()))) {
      throw new Error(`${field} color must be a hex color like #fff or #ffffff`)
    }
    unique(seenDeploymentNames, name, source, `Duplicate deployment name: ${name}`)
    unique(seenDeploymentOrigins, origin, source, `Duplicate deployment origin: ${origin}`)
    return { name, url: origin, color: entry.color?.trim() }
  })

  // Parse and validate labels
  const labels: LabelConfig[] = []
  const seenLabelIds = new Map<string, string | undefined>()

  for (const l of parsed.labels || []) {
    const source = at(l)

    // Validate required fields
    if (!l.id || typeof l.id !== 'string' || !l.id.trim()) {
      throw new Error('Label missing required field: id (must be non-empty string)')
    }
    if (!l.name || typeof l.name !== 'string' || !l.name.trim()) {
      throw new Error(`Label ${l.id} missing required field: name (must be non-empty string)`)
    }
    if (!l.color || typeof l.color !== 'string') {
      throw new Error(`Label ${l.id} missing required field: color`)
    }

    const labelId = l.id.trim()
    const labelName = l.name.trim()
    const labelColor = l.color.trim()

    // Check unique ID
    unique(seenLabelIds, labelId, source, `Duplicate label ID: ${labelId}`)

    // Validate color format
    if (!isValidHexColor(labelColor)) {
      throw new Error(`Label ${labelId} has invalid color: ${labelColor} (must be hex format like #fff or #ffffff)`)
    }

    labels.push({
      id: labelId,
      name: labelName,
      color: labelColor,
    })
  }

  // Parse and validate groups
  const groups: GroupConfig[] = []
  const seenGroupIds = new Map<string, string | undefined>()

  for (const g of parsed.groups || []) {
    const source = at(g)

    // Validate required fields
    if (!g.id || typeof g.id !== 'string' || !g.id.trim()) {
      throw new Error('Group missing required field: id (must be non-empty string)')
    }
    if (!g.name || typeof g.name !== 'string' || !g.name.trim()) {
      throw new Error(`Group ${g.id} missing required field: name (must be non-empty string)`)
    }
    if (!Array.isArray(g.members)) {
      throw new Error(`Group ${g.id} missing required field: members (must be an array)`)
    }

    const groupId = g.id.trim()
    const groupName = g.name.trim()

    // Check unique ID
    unique(seenGroupIds, groupId, source, `Duplicate group ID: ${groupId}`)

    // Validate members are strings
    const members: string[] = []
    for (const member of g.members) {
      if (typeof member !== 'string' || !member.trim()) {
        throw new Error(`Group ${groupId} has invalid member: must be non-empty string`)
      }
      const trimmed = member.trim()
      // Group members are bare user emails. A `user:`/`group:`/`agent:` prefix is
      // [[iam]] member syntax that never matches here — reject it rather than fail silently.
      // Agents in particular are an intentionally distinct principal class: grant them
      // directly with an [[iam]] rule using member "agent:<id>".
      const prefixMatch = IAM_MEMBER_PREFIX_RE.exec(trimmed)
      if (prefixMatch) {
        throw new Error(`Group ${groupId} member "${trimmed}": group members are bare user emails; the "${prefixMatch[1]}:" prefix is [[iam]] member syntax`)
      }
      members.push(trimmed)
    }

    groups.push({
      id: groupId,
      name: groupName,
      members,
    })
  }

  // Parse and validate users
  const users: UserConfig[] = []
  const seenEmails = new Map<string, string | undefined>()

  for (const u of parsed.users || []) {
    const source = at(u)

    if (!u.email || typeof u.email !== 'string' || !u.email.trim()) {
      throw new Error('User entry missing required field: email (must be non-empty string)')
    }

    const email = u.email.trim()
    if (!EMAIL_RE.test(email)) {
      throw new Error(`User entry has invalid email: ${email}`)
    }
    unique(seenEmails, email, source, `Duplicate user email: ${email}`)

    users.push({
      email,
      password: typeof u.password === 'string' ? u.password : undefined,
      owner: u.owner === true,
    })
  }

  // Ensure at least one owner exists
  const hasExplicitOwner = users.some(u => u.owner)
  if (!hasExplicitOwner && users.length > 0) {
    users[0].owner = true
  }

  // Parse and validate connections
  const connections: ConnectionConfig[] = []
  const seenIds = new Map<string, string | undefined>()

  for (const c of parsed.connections || []) {
    const source = at(c)

    // Validate required fields
    if (!c.id || typeof c.id !== 'string') {
      throw new Error('Connection missing required field: id')
    }
    if (!c.name || typeof c.name !== 'string') {
      throw new Error(`Connection ${c.id} missing required field: name`)
    }
    if (!c.host || typeof c.host !== 'string') {
      throw new Error(`Connection ${c.id} missing required field: host`)
    }
    if (c.database !== undefined) {
      const name = JSON.stringify(c.database)
      throw new Error(`Connection ${c.id}: replace database = ${name} with databases = [${name}]`)
    }
    const names = c.databases
    if (!Array.isArray(names) || !names.length || names.some(name => typeof name !== 'string' || !name.trim() || name.includes('\0'))) {
      throw new Error(`Connection ${c.id}: databases must be a non-empty array of database names`)
    }
    if (new Set(names).size !== names.length) {
      throw new Error(`Connection ${c.id}: duplicate database names`)
    }
    if (names.includes('*') && names.length !== 1) {
      throw new Error(`Connection ${c.id}: "*" must be the only entry in databases`)
    }
    const databases = names[0] === '*' ? '*' : names
    const defaultDatabase = c.default_database === undefined
      ? (databases === '*' ? 'postgres' : databases[0])
      : c.default_database
    if (typeof defaultDatabase !== 'string' || !defaultDatabase.trim() || defaultDatabase === '*' || defaultDatabase.includes('\0')
      || (databases !== '*' && !databases.includes(defaultDatabase))) {
      throw new Error(`Connection ${c.id}: default_database must name a database allowed by databases`)
    }
    if (!c.username || typeof c.username !== 'string') {
      throw new Error(`Connection ${c.id} missing required field: username`)
    }

    // Check unique ID
    unique(seenIds, c.id, source, `Duplicate connection id: ${c.id}`)

    // Validate ssl_mode if provided
    const sslMode = (c.ssl_mode as SslMode) || 'prefer'
    if (!validSslModes.includes(sslMode)) {
      throw new Error(`Connection ${c.id} has invalid ssl_mode: ${sslMode}`)
    }

    // Validate color if provided
    let color: string | undefined = undefined
    if (c.color !== undefined) {
      if (typeof c.color !== 'string' || !isValidHexColor(c.color.trim())) {
        throw new Error(`Connection ${c.id} has invalid color: ${c.color} (must be hex format like #fff or #ffffff)`)
      }
      color = c.color.trim()
    }

    // Validate labels if provided
    const connectionLabels: string[] = []
    if (c.labels) {
      if (!Array.isArray(c.labels)) {
        throw new Error(`Connection ${c.id} has invalid labels field: must be an array`)
      }
      for (const labelId of c.labels) {
        if (typeof labelId !== 'string') {
          throw new Error(`Connection ${c.id} has invalid label ID: must be string`)
        }
        if (!seenLabelIds.has(labelId)) {
          const availableLabels = Array.from(seenLabelIds.keys()).join(', ')
          throw new Error(
            `Connection ${c.id} references unknown label '${labelId}'. Available labels: ${availableLabels || '(none)'}`
          )
        }
        connectionLabels.push(labelId)
      }
    }

    connections.push({
      id: c.id,
      name: c.name,
      host: c.host,
      port: typeof c.port === 'number' ? c.port : 5432,
      databases,
      default_database: defaultDatabase,
      username: c.username,
      password: typeof c.password === 'string' ? c.password : undefined,
      password_command: parsePasswordCommand(c.id, c),
      ssl_mode: sslMode,
      ssl_ca: typeof c.ssl_ca === 'string' ? c.ssl_ca : undefined,
      ssl_cert: typeof c.ssl_cert === 'string' ? c.ssl_cert : undefined,
      ssl_key: typeof c.ssl_key === 'string' ? c.ssl_key : undefined,
      color,
      labels: connectionLabels.length > 0 ? connectionLabels : undefined,
      lock_timeout: typeof c.lock_timeout === 'string' ? c.lock_timeout : undefined,
      statement_timeout: typeof c.statement_timeout === 'string' ? c.statement_timeout : undefined,
      lazy: c.lazy === true,
    })
  }

  // Parse and validate auth config
  let auth: AuthConfig | undefined = undefined
  if (parsed.auth) {
    const a = parsed.auth
    at(a.jwt_secret === undefined ? 'auth' : 'auth.jwt_secret')

    // Validate jwt_secret
    if (!a.jwt_secret || typeof a.jwt_secret !== 'string') {
      throw new Error('Auth config missing required field: jwt_secret')
    }
    if (a.jwt_secret.length < 32) {
      throw new Error('Auth jwt_secret must be at least 32 characters')
    }

    // Parse [[auth.providers]] array
    const providers: AuthProviderConfig[] = []
    const rawProviders = a.providers
    const validProviderTypes = ['google', 'keycloak', 'okta', 'oidc']
    if (rawProviders && Array.isArray(rawProviders)) {
      for (const raw of rawProviders) {
        at(raw)

        if (!raw.type || typeof raw.type !== 'string') {
          throw new Error('Auth provider missing required field: type')
        }
        if (!validProviderTypes.includes(raw.type)) {
          throw new Error(`Auth provider has invalid type: ${raw.type}. Must be one of: ${validProviderTypes.join(', ')}`)
        }
        if (!raw.client_id || typeof raw.client_id !== 'string') {
          throw new Error(`${raw.type} provider missing required field: client_id`)
        }
        if (!raw.client_secret || typeof raw.client_secret !== 'string') {
          throw new Error(`${raw.type} provider missing required field: client_secret`)
        }

        // issuer_url required for keycloak, okta and oidc
        if ((raw.type === 'keycloak' || raw.type === 'okta' || raw.type === 'oidc') && (!raw.issuer_url || typeof raw.issuer_url !== 'string')) {
          throw new Error(`${raw.type} provider missing required field: issuer_url`)
        }

        if (raw.token_auth_method !== undefined && raw.token_auth_method !== 'client_secret_basic' && raw.token_auth_method !== 'client_secret_post') {
          throw new Error(`${raw.type} provider has invalid token_auth_method: ${raw.token_auth_method}. Must be one of: client_secret_basic, client_secret_post`)
        }

        providers.push({
          type: raw.type as AuthProviderConfig['type'],
          client_id: raw.client_id,
          client_secret: raw.client_secret,
          issuer_url: typeof raw.issuer_url === 'string' ? raw.issuer_url.replace(/\/+$/, '') : undefined,
          name: typeof raw.name === 'string' ? raw.name : undefined,
          token_auth_method: raw.token_auth_method as AuthProviderConfig['token_auth_method'],
        })
      }
    }

    // Validate external_url is set when OAuth providers are enabled
    if (rawProviders?.length && !external_url) {
      at(rawProviders[0])
      throw new Error('[general] external_url is required when OAuth providers are enabled')
    }

    at('auth')
    // Validate at least one [[users]] entry exists when auth is enabled
    if (users.length === 0) {
      throw new Error('[auth] section requires at least one [[users]] entry')
    }

    auth = {
      jwt_secret: a.jwt_secret,
      signin_expiry: typeof a.signin_expiry === 'string' ? a.signin_expiry : undefined,
      providers,
    }
  }

  // Parse and validate AI config
  let ai: AIConfig | undefined = undefined
  const rawAI = parsed.ai
  if (rawAI?.providers && Array.isArray(rawAI.providers)) {
    const providers: AIProviderConfig[] = []
    const seenProviderIds = new Map<string, string | undefined>()
    const validVendors: Vendor[] = ['openai', 'anthropic', 'google', 'openai-compatible']

    for (const p of rawAI.providers) {
      const source = at(p)

      if (!p.id || typeof p.id !== 'string' || !p.id.trim()) {
        throw new Error('AI provider missing required field: id')
      }
      if (!p.vendor || typeof p.vendor !== 'string') {
        throw new Error(`AI provider ${p.id} missing required field: vendor`)
      }
      if (!validVendors.includes(p.vendor as Vendor)) {
        throw new Error(`AI provider ${p.id} has invalid vendor: ${p.vendor}. Must be one of: ${validVendors.join(', ')}`)
      }
      if (!p.model || typeof p.model !== 'string') {
        throw new Error(`AI provider ${p.id} missing required field: model`)
      }
      // api_key is required for hosted vendors but optional for openai-compatible, since
      // local providers (Ollama, vLLM) run without authentication
      if (p.api_key !== undefined && typeof p.api_key !== 'string') {
        throw new Error(`AI provider ${p.id} field api_key must be a string`)
      }
      const apiKey = typeof p.api_key === 'string' ? p.api_key.trim() : undefined
      if (p.vendor !== 'openai-compatible' && !apiKey) {
        throw new Error(`AI provider ${p.id} missing required field: api_key`)
      }

      // base_url is required for openai-compatible providers and must be a valid http(s) URL
      let baseUrl: string | undefined = undefined
      if (p.vendor === 'openai-compatible') {
        const trimmedBaseUrl = typeof p.base_url === 'string' ? p.base_url.trim() : ''
        if (!trimmedBaseUrl) {
          throw new Error(`AI provider ${p.id} with vendor openai-compatible requires field: base_url`)
        }
        validateHttpUrl(trimmedBaseUrl, `AI provider ${p.id} base_url`)
        baseUrl = trimmedBaseUrl
      }

      const providerId = p.id.trim()
      unique(seenProviderIds, providerId, source, `Duplicate AI provider ID: ${providerId}`)

      providers.push({
        id: providerId,
        name: typeof p.name === 'string' ? p.name.trim() : providerId,
        vendor: p.vendor as Vendor,
        model: p.model.trim(),
        api_key: apiKey || undefined,
        base_url: baseUrl,
      })
    }

    if (providers.length > 0) {
      ai = { providers }
    }
  }

  // Parse and validate agents (non-human MCP principals)
  const agents: AgentConfig[] = []
  const seenAgentIds = new Map<string, string | undefined>()
  const seenAgentTokens = new Map<string, string | undefined>()
  const rawAgents = parsed.agents || []

  for (let i = 0; i < rawAgents.length; i++) {
    const a = rawAgents[i]
    const source = at(a)
    const label = (typeof a.id === 'string' && a.id.trim()) || `#${i + 1}`

    if (!a.id || typeof a.id !== 'string' || !a.id.trim()) {
      throw new Error(`Agent ${label} missing required field: id`)
    }
    const id = a.id.trim()
    unique(seenAgentIds, id, source, `Duplicate agent id: ${id}`)

    if (!a.token || typeof a.token !== 'string' || !a.token.trim()) {
      throw new Error(`Agent ${id} missing required field: token`)
    }
    const token = a.token.trim()
    unique(seenAgentTokens, token, source, `Duplicate agent token (agent ${id})`)

    const name = typeof a.name === 'string' && a.name.trim() ? a.name.trim() : id

    // on_behalf_of turns the agent into a delegated principal bounded by that user.
    let onBehalfOf: string | undefined
    if (a.on_behalf_of !== undefined) {
      if (typeof a.on_behalf_of !== 'string' || !a.on_behalf_of.trim()) {
        throw new Error(`Agent ${id} has invalid on_behalf_of: must be a non-empty string`)
      }
      onBehalfOf = a.on_behalf_of.trim()
      if (!EMAIL_RE.test(onBehalfOf)) {
        throw new Error(`Agent ${id} on_behalf_of is not a valid email: ${onBehalfOf}`)
      }
      if (!seenEmails.has(onBehalfOf)) {
        throw new Error(`Agent ${id} on_behalf_of references unknown user: ${onBehalfOf}`)
      }
    }

    // Caps only narrow a delegated agent; pure agents are granted via [[iam]] agent: rules.
    let permissions: Permission[] | undefined
    if (a.permissions !== undefined) {
      if (!onBehalfOf) {
        throw new Error(`Agent ${id}: 'permissions' cap requires on_behalf_of (pure agents are granted via [[iam]] rules with agent:${id})`)
      }
      permissions = parsePermissionList(a.permissions, `Agent ${id} permissions`)
    }

    let connections: string[] | undefined
    if (a.connections !== undefined) {
      if (!onBehalfOf) {
        throw new Error(`Agent ${id}: 'connections' cap requires on_behalf_of`)
      }
      if (!Array.isArray(a.connections)) {
        throw new Error(`Agent ${id} connections must be an array`)
      }
      connections = []
      for (const rawCid of a.connections) {
        if (typeof rawCid !== 'string' || !rawCid.trim()) {
          throw new Error(`Agent ${id} has invalid connection id: must be a non-empty string`)
        }
        const cid = rawCid.trim()
        if (!seenIds.has(cid)) {
          throw new Error(`Agent ${id} references unknown connection: ${cid}`)
        }
        connections.push(cid)
      }
    }

    agents.push({ id, name, token, onBehalfOf, permissions, connections })
  }

  // Parse and validate IAM rules
  const iam: IAMRule[] = []
  const rawIAM = parsed.iam || []

  for (let i = 0; i < rawIAM.length; i++) {
    const rule = rawIAM[i]
    const ruleLabel = at(rule) ? 'IAM rule' : `IAM rule ${i + 1}`

    // Validate connection
    if (!rule.connection || typeof rule.connection !== 'string') {
      throw new Error(`${ruleLabel} missing required field: connection`)
    }
    const connection = rule.connection.trim()
    if (connection !== '*' && !seenIds.has(connection)) {
      throw new Error(`${ruleLabel} references unknown connection: ${connection}`)
    }

    // Validate permissions
    const permissions = parsePermissionList(rule.permissions, `${ruleLabel} permissions`)

    // Validate members
    if (!Array.isArray(rule.members) || rule.members.length === 0) {
      throw new Error(`${ruleLabel} missing required field: members (must be non-empty array)`)
    }
    const members: string[] = []
    for (const member of rule.members) {
      if (typeof member !== 'string' || !member.trim()) {
        throw new Error(`${ruleLabel} has invalid member: must be non-empty string`)
      }
      const m = member.trim()
      if (m === '*') {
        members.push(m)
      } else if (m.startsWith('user:')) {
        const email = m.slice(5)
        if (!email) {
          throw new Error(`${ruleLabel} has invalid member: user: prefix requires an email`)
        }
        members.push(m)
      } else if (m.startsWith('group:')) {
        const groupId = m.slice(6)
        if (!groupId) {
          throw new Error(`${ruleLabel} has invalid member: group: prefix requires a group ID`)
        }
        if (!seenGroupIds.has(groupId)) {
          throw new Error(`${ruleLabel} references unknown group: ${groupId}`)
        }
        members.push(m)
      } else if (m.startsWith('agent:')) {
        const agentId = m.slice(6)
        if (!agentId) {
          throw new Error(`${ruleLabel} has invalid member: agent: prefix requires an agent ID`)
        }
        if (!seenAgentIds.has(agentId)) {
          throw new Error(`${ruleLabel} references unknown agent: ${agentId}`)
        }
        members.push(m)
      } else {
        throw new Error(`${ruleLabel} has invalid member format: ${m}. Must be "*", "user:xxx", "group:xxx", or "agent:xxx"`)
      }
    }

    iam.push({ connection, permissions, members })
  }

  return { external_url, banner, branding, deployments, audit, users, groups, labels, connections, auth, ai, agents, iam }
}

export function getLabels(): LabelConfig[] {
  return loadedConfig.labels
}

export function getGroups(): GroupConfig[] {
  return loadedConfig.groups
}

export function getGroupById(id: string): GroupConfig | undefined {
  return loadedConfig.groups.find((g) => g.id === id)
}

export function getGroupsForUser(email: string): GroupConfig[] {
  return loadedConfig.groups.filter((g) => g.members.includes(email))
}

export function getConnections(): ConnectionConfig[] {
  return loadedConfig.connections
}

export function getConnectionById(id: string): ConnectionConfig | undefined {
  return loadedConfig.connections.find((c) => c.id === id)
}

export function getAuthConfig(): AuthConfig | undefined {
  return loadedConfig.auth
}

export function getAuthProvider(type: string): AuthProviderConfig | undefined {
  return loadedConfig.auth?.providers.find((p) => p.type === type)
}

export function getUsers(): UserConfig[] {
  return loadedConfig.users
}

export function getUserByEmail(email: string): UserConfig | undefined {
  return loadedConfig.users.find((u) => u.email === email)
}

export function isOwner(email: string): boolean {
  return getUserByEmail(email)?.owner === true
}

export function isAuthEnabled(): boolean {
  return loadedConfig.auth !== undefined
}

export function getExternalUrl(): string | undefined {
  return loadedConfig.external_url?.replace(/\/+$/, '')
}

export function getBanner(): BannerConfig | undefined {
  return loadedConfig.banner
}

export function getBranding(): BrandingConfig | undefined {
  return loadedConfig.branding
}

export function getDeployments(): DeploymentConfig[] | undefined {
  return loadedConfig.deployments
}

export function getAuditRetentionDays(): number | undefined {
  return loadedConfig.audit?.retentionDays
}

export function getAIConfig(): AIConfig | undefined {
  return loadedConfig.ai
}

export function getAIProviders(): AIProviderConfig[] {
  return loadedConfig.ai?.providers ?? []
}

export function getAIProviderById(id: string): AIProviderConfig | undefined {
  return loadedConfig.ai?.providers.find((p) => p.id === id)
}

export function getAgents(): AgentConfig[] {
  return loadedConfig.agents
}

export function getAgentById(id: string): AgentConfig | undefined {
  return loadedConfig.agents.find((a) => a.id === id)
}

// Resolve an MCP bearer token to the agent it authenticates. Returns undefined for unknown tokens.
export function getAgentByToken(token: string): AgentConfig | undefined {
  return loadedConfig.agents.find((a) => a.token === token)
}

export function getIAMRules(): IAMRule[] {
  return loadedConfig.iam
}

export function loadDemoConfig(port: number): void {
  demoMode = true
  loadedConfig = {
    ...DEFAULT_CONFIG,
    connections: [{
      id: 'demo',
      name: 'Demo Database',
      host: '127.0.0.1',
      port,
      databases: ['postgres'],
      default_database: 'postgres',
      username: 'postgres',
      ssl_mode: 'disable',
    }],
  }
}

export function isDemoMode(): boolean {
  return demoMode
}
