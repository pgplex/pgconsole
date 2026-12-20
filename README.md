> [!NOTE]
> pgplex: The Postgres Toolchain for Humans and Agents - **pgconsole** · [pgschema](https://github.com/pgplex/pgschema) · [pgtui](https://github.com/pgplex/pgtui) · [pgparser](https://github.com/pgplex/pgparser)
> 
> Brought to you by [Bytebase](https://www.bytebase.com/), open-source database governance platform.

![](https://raw.githubusercontent.com/pgplex/website/refs/heads/main/public/banner-pgconsole.png)

<table align="center"><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/sql-editor/sql-editor-overview.webp" alt="pgconsole SQL editor" />
</td></tr></table>

**pgconsole** is a web-based PostgreSQL editor. Run it with a TOML file and no separate configuration database. Connect your team to PostgreSQL with access control and audit logging built in.

<a href="https://www.star-history.com/?repos=pgplex%2Fpgconsole&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&legend=top-left" />
 </picture>
</a>

## Installation

Visit https://www.pgconsole.com/docs/getting-started/quickstart

### Prerequisites

- Node.js 20+ for npm or npx, or Docker for the container image

### npm

```bash
npm install -g @pgplex/pgconsole
pgconsole --config pgconsole.toml
```

### npx

```bash
npx @pgplex/pgconsole --config pgconsole.toml
```

### Docker

```bash
docker run -p 127.0.0.1:9876:9876 -v /path/to/pgconsole.toml:/etc/pgconsole.toml:ro pgplex/pgconsole
```

With no configuration file or `PGCONSOLE_CONFIG` value, pgconsole starts in demo mode with a bundled sample database. The Docker image also checks `/etc/pgconsole.toml`.

## Features

### SQL Editor

A full-featured SQL workspace for writing, running, editing, and inspecting PostgreSQL, with parser-powered intelligence in the editor.

- **Autocomplete** — context-aware suggestions for tables, columns, joins, and CTEs
- **Formatting** — pretty-print or collapse SQL to one line
- **Error detection** — red underlines with hover tooltips
- **Code folding** — collapse `SELECT`, `WITH`, and other blocks
- **Function signature help** — parameter hints as you type
- **[Local SQL files](https://www.pgconsole.com/docs/features/sql-editor#open-sql-files)** — drop `.sql` files into the editor or press `⌘O` / `Ctrl+O` to open each file in a new tab
- **Result grid & inline editing** — virtual-scrolling query results with staged edits, generated SQL previews, and optional AI risk assessment before execution
- **Schema browser** — inspect tables, views, materialized views, functions, and procedures with metadata, indexes, constraints, triggers, and grants
- **Table imports** — preview [CSV](https://www.pgconsole.com/docs/features/import-export#import-csv), [Excel](https://www.pgconsole.com/docs/features/import-export#import-excel), or [JSON (including JSON Lines)](https://www.pgconsole.com/docs/features/import-export#import-json) files and map columns before inserting rows into an existing table
- **[Table exports](https://www.pgconsole.com/docs/features/import-export#export-a-table)** — download a whole table as CSV, TSV, JSON, Excel, or SQL `INSERT` statements

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/sql-editor/sql-editor-autocomplete.webp" alt="Autocomplete" />
</td></tr></table>

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/sql-editor/sql-editor-staged-changes.webp" alt="Staged changes preview" />
</td></tr></table>

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/sql-editor/sql-editor-schema-tab.webp" alt="Schema browser" />
</td></tr></table>

### AI Assistant

Generate, explain, fix, and rewrite SQL with an AI assistant that understands your schema context. Supports OpenAI, Anthropic, Google, and OpenAI-compatible endpoints. See [what the provider receives](https://www.pgconsole.com/docs/features/ai-assistant#schema-context).

- **Text-to-SQL** — describe a query in natural language, get SQL back
- **Explain SQL** — get plain-language explanations of any query
- **Fix SQL** — AI-powered error correction from inline linting
- **Rewrite SQL** — optimize queries for performance or readability
- **Risk assessment** — analyze staged changes for potential risks before execution

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/ai-assistant/ai-text-to-sql.webp" alt="AI Text-to-SQL" />
</td></tr></table>

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/ai-assistant/ai-risk-assessment.webp" alt="AI risk assessment" />
</td></tr></table>

### MCP Server

Expose your Postgres connections to external AI agents (Claude, Cursor, IDEs, CI bots) over the [Model Context Protocol](https://modelcontextprotocol.io) — without handing out raw database credentials. Agents connect to a remote MCP endpoint and inherit the same IAM, permission, and audit controls as human users.

- **Remote & token-authenticated** — a Streamable HTTP endpoint at `/mcp`; each agent authenticates with `Authorization: Bearer <token>`
- **Two agent kinds** — a *pure* service account (authorized by `agent:<id>` IAM rules) or a *delegated* agent that acts on behalf of a user, optionally capped to fewer permissions or connections
- **Permission-shaped tools** — every agent can `list_connections`; catalog tools (`list_databases`, `list_objects`, `describe_table`) appear once it has an accessible connection, and execution tools unlock per grant: `explain_query` (`explain`), `query` (`read`), `write_data` (`write`), `run_ddl` (`ddl`)
- **SQL execution** — pgconsole checks statements against the agent's permissions and logs execution with the agent ID

Add this example to an [authenticated configuration](https://www.pgconsole.com/docs/authentication/overview) with a `staging` connection. Replace the token and keep the IAM rules for your human users.

```toml
# A standalone agent, authorized via [[iam]] just like a user
[[agents]]
id = "ci-bot"
name = "CI Pipeline"
token = "generate-a-long-random-secret"   # openssl rand -hex 32

[[iam]]
connection = "staging"
permissions = ["read", "ddl"]
members = ["agent:ci-bot"]
```

### Database Access Control

Fine-grained IAM controls who can read, write, or administer each connection. Enable `[auth]` and define at least one `[[iam]]` rule. Otherwise, users and standalone agents have full access to all connections. PostgreSQL still enforces the privileges of the login configured for each connection.

- **Default deny** — users have no access unless a rule explicitly grants it
- **Connection-scoped** — permissions are granted per connection, not globally
- **Disjoint permissions** — `read`, `write`, `ddl`, `admin`, `explain`, `execute`, `export` are independent

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/database-access-control/iam-permission-denied.webp" alt="Permission denied" />
</td></tr></table>

<table><tr><td>
  <img src="https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/database-access-control/iam-permission-badge.webp" alt="Permission badge" />
</td></tr></table>

### Audit Log

pgconsole writes [audit events](https://www.pgconsole.com/docs/features/audit-log) for SQL execution, exports, and authentication as JSON to stdout. Forward these logs for retention across restarts.

```json
{
  "type": "audit",
  "ts": "2024-01-15T10:32:15.456Z",
  "action": "sql.execute",
  "actor": "alice@example.com",
  "connection": "prod-db",
  "database": "myapp",
  "success": true,
  "source": "web",
  "sql": "SELECT * FROM users WHERE active = true",
  "duration_ms": 45,
  "row_count": 150
}
```

### Connections and Deployments

You can define connections, users, groups, access rules, and AI providers in one `pgconsole.toml` file or use `include` to [split the configuration across files](https://www.pgconsole.com/docs/configuration/split-configuration).

- **[Database switching](https://www.pgconsole.com/docs/features/database-switching)** — list databases in `databases` or use `databases = ["*"]` for discovery. Set `default_database` to choose which opens first. Each database keeps its own tabs and results.
- **[TLS certificates](https://www.pgconsole.com/docs/configuration/config#tls-and-startup-checks)** — trust a private CA with `ssl_ca` and use `ssl_cert` and `ssl_key` for mutual TLS. Any certificate file enables `ssl_mode = "verify-full"`.
- **[Dynamic passwords](https://www.pgconsole.com/docs/features/dynamic-passwords)** — use `password_command` to fetch a password or short-lived token on the server. Set `password_cache_ttl` to reuse it per connection.
- **[Deployment switcher](https://www.pgconsole.com/docs/features/deployment-switcher)** — give each `[[deployments]]` entry a `name`, `url`, and optional `color` to distinguish environments. Open another deployment in a new tab without losing your place.

**Upgrading to v2?** Replace `database = "myapp"` with `databases = ["myapp"]` in each connection. All databases on a connection share the same IAM rules.

Replace the example credentials and generate a unique JWT secret before starting the server.

```toml
[auth]
jwt_secret = "replace-with-output-of-openssl-rand-hex-32"

[[users]]
email = "admin@example.com"
password = "replace-admin-password"
owner = true

[[users]]
email = "analyst@example.com"
password = "replace-analyst-password"

[[groups]]
id = "dba"
name = "Database administrators"
members = ["admin@example.com"]

[[connections]]
id = "production"
name = "Production"
host = "db.example.com"
port = 5432
databases = ["myapp"]
username = "app_user"
password = "..."

[[iam]]
connection = "production"
permissions = ["read", "explain", "export"]
members = ["*"]

[[iam]]
connection = "production"
permissions = ["*"]
members = ["group:dba"]

[[ai.providers]]
id = "claude"
vendor = "anthropic"
model = "claude-sonnet-4-20250514"
api_key = "sk-ant-..."
```

## Getting Help

- [Website](https://www.pgconsole.com)
- [Docs](https://www.pgconsole.com/docs)
- [Blog](https://www.pgconsole.com/blog)
- [GitHub Issues](https://github.com/pgplex/pgconsole/issues)

## Development

> [!NOTE]
> **For external contributors**: If you want to request a feature, please create a GitHub issue to discuss first instead of creating a PR directly.

```bash
git clone https://github.com/pgplex/pgconsole.git
cd pgconsole
pnpm install
pnpm dev        # Start dev server (frontend + backend)
pnpm build      # Production build
pnpm test run   # Run the Vitest suite once
```

### Website and documentation

Mintlify serves the homepage, guides, and blog from `docs/`. The introduction at `/docs` lives in `docs/docs.mdx`, and the guides live in `docs/docs/`. Run `cd docs && npx mint dev` to preview the site.

To publish a post, add `docs/blog/<slug>.mdx`, link it from `docs/blog.mdx`, and add `blog/<slug>` to the Blog group in `docs/docs.json`.

## Sponsor

[Bytebase](https://www.bytebase.com?utm_sourcepgconsole) - open source, web-based database DevSecOps platform.

<a href="https://www.bytebase.com?utm_sourcepgconsole"><img src="https://raw.githubusercontent.com/pgplex/pgschema/main/docs/images/bytebase.webp" /></a>
