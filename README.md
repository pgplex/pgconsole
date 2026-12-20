# pgconsole

**Postgres editor for humans and agents**

pgconsole is an open source, self-hosted SQL editor and MCP server. Your team works in a browser. Coding agents connect to `/mcp`. Configure connections, permissions, and audit logging for both in one TOML file. Postgres credentials stay on the server.

[Live demo](https://demo.pgconsole.com) · [Quickstart](https://www.pgconsole.com/docs/getting-started/quickstart) · [Docs](https://www.pgconsole.com/docs) · [Blog](https://www.pgconsole.com/blog) · [Issues](https://github.com/pgplex/pgconsole/issues)

![pgconsole SQL editor with the schema browser, query results, and AI chat](https://raw.githubusercontent.com/pgplex/pgconsole/main/docs/images/features/sql-editor/sql-editor-overview.webp)

## Try it locally

Run either command, then open [localhost:9876](http://localhost:9876). With no configuration, pgconsole starts an in-memory sample database that resets on restart.

```bash
# Node.js 20+
npx @pgplex/pgconsole@latest
```

```bash
# Docker
docker run -p 127.0.0.1:9876:9876 pgplex/pgconsole
```

## Features

- [SQL editor](https://www.pgconsole.com/docs/features/sql-editor) with PostgreSQL-aware autocomplete, formatting, error detection, and a schema browser. Open local SQL files, edit results, and review generated SQL before applying changes.
- [MCP server](https://www.pgconsole.com/docs/features/mcp-server) for coding agents and CI jobs. Agents can inspect schemas, run queries, and explain query plans within their permissions.
- [Access control](https://www.pgconsole.com/docs/features/database-access-control) for users, groups, and agents. Sign in with local accounts, Google, Okta, Keycloak, or another OpenID Connect provider.
- [Audit log](https://www.pgconsole.com/docs/features/audit-log) for SQL execution, exports, and sign-ins. Review recent events in the browser or collect JSON from stdout for long-term retention.
- [AI assistant](https://www.pgconsole.com/docs/features/ai-assistant) for generating, explaining, and fixing SQL inside the editor. Connect OpenAI, Anthropic, Google, or an OpenAI-compatible endpoint. Review [what the provider receives](https://www.pgconsole.com/docs/features/ai-assistant#schema-context).
- [Import and export](https://www.pgconsole.com/docs/features/import-export) for CSV, Excel, JSON, and more. Map file columns before importing, download query results, or export a whole table as SQL `INSERT` statements.

## Connect your own Postgres server

Create `pgconsole.toml` using the [quickstart](https://www.pgconsole.com/docs/getting-started/quickstart) or the [complete example](https://www.pgconsole.com/docs/configuration/config#complete-example). Replace sample credentials, keep secrets out of Git, and restart pgconsole after configuration changes. There's no separate configuration database to run.

> [!IMPORTANT]
> Before sharing pgconsole, configure [authentication](https://www.pgconsole.com/docs/authentication/overview) and at least one [IAM rule](https://www.pgconsole.com/docs/features/database-access-control). If either is missing, users and standalone agents have full access to every configured connection. Without authentication, the editor also allows guest access.

```bash
npx @pgplex/pgconsole@latest --config pgconsole.toml
```

```bash
docker run -p 127.0.0.1:9876:9876 \
  -v "$PWD/pgconsole.toml:/etc/pgconsole.toml:ro" pgplex/pgconsole
```

**Upgrading from 1.x?** Replace `database = "myapp"` with `databases = ["myapp"]` in each connection. Keep the existing connection ID and database name.

### Give an agent a subset of your permissions

Alice can read and write staging data. Her coding agent can inspect the schema and run read queries. The audit log records both Alice's email and the agent ID for queries the agent runs on her behalf.

Add this example to an authenticated configuration with a `staging` connection and an `alice@example.com` user. Replace the token with the output of `openssl rand -hex 32`.

```toml
[[iam]]
connection = "staging"
members = ["user:alice@example.com"]
permissions = ["read", "write"]

[[agents]]
id = "alice-investigator"
on_behalf_of = "alice@example.com"
connections = ["staging"]
permissions = ["read"]
token = "replace-with-a-unique-random-token"
```

Restart pgconsole and [connect your MCP client](https://www.pgconsole.com/docs/features/mcp-server#connecting-a-client) with the agent's token. Ask it to list its connections. It should report only `staging` with `read` access. If Alice loses access to staging, her agent loses it too.

### Manage multiple databases and deployments

- **One Postgres server.** [List databases](https://www.pgconsole.com/docs/features/database-switching) with `databases = ["store", "billing"]` or use `databases = ["*"]` for discovery. All databases on a connection share its permissions, including newly discovered ones.
- **Multiple servers.** Define separate connections for different credentials or grants. [Split configuration files](https://www.pgconsole.com/docs/configuration/split-configuration) to review access changes separately. Use [dynamic passwords](https://www.pgconsole.com/docs/features/dynamic-passwords) for rotating credentials or [client certificates](https://www.pgconsole.com/docs/configuration/config#tls-and-startup-checks) for mutual TLS.
- **Isolated networks.** Run one pgconsole instance per network. The [deployment switcher](https://www.pgconsole.com/docs/features/deployment-switcher) lets your browser open each instance without connecting the networks to each other.

[Explore use cases](https://www.pgconsole.com/docs/getting-started/use-cases) · [Choose a deployment pattern](https://www.pgconsole.com/docs/configuration/deployment-patterns) · [Configuration reference](https://www.pgconsole.com/docs/configuration/config)

## Development

> [!NOTE]
> To propose a feature, [open an issue](https://github.com/pgplex/pgconsole/issues) for discussion before submitting a pull request.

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

## The pgplex toolchain

[pgconsole](https://www.pgconsole.com) · [pgschema](https://www.pgschema.com) · [pgtui](https://github.com/pgplex/pgtui) · [pgparser](https://github.com/pgplex/pgparser)

![pgconsole and the pgplex Postgres tools for humans and agents](https://raw.githubusercontent.com/pgplex/website/refs/heads/main/public/banner-pgconsole.png)

<details>
<summary>Star history</summary>

<a href="https://www.star-history.com/?repos=pgplex%2Fpgconsole&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=pgplex/pgconsole&type=date&legend=top-left" />
 </picture>
</a>

</details>

## Sponsor

[Bytebase](https://www.bytebase.com?utm_source=pgconsole) sponsors pgconsole.

<a href="https://www.bytebase.com?utm_source=pgconsole"><img src="https://raw.githubusercontent.com/pgplex/pgschema/main/docs/images/bytebase.webp" alt="Bytebase" /></a>
