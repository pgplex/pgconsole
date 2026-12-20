# Testing AI prompts

Each [prompt](https://github.com/pgplex/pgconsole/tree/main/server/ai/prompts) has one Markdown file per version. Run the offline tests from the repository root.

```sh
pnpm test:prompts
pnpm test:prompts -t text-to-sql
```

The [tests](https://github.com/pgplex/pgconsole/blob/main/tests/ai-prompts.test.ts) discover all versions, render them with the same example inputs, and compare the exact system and user messages against [reviewed snapshots](https://github.com/pgplex/pgconsole/blob/main/tests/__snapshots__/ai-prompts.test.ts.snap). They run in CI without a database, an API key, or a model. They check what pgconsole sends. Evaluating the model's response requires a separate provider run.

The server uses v4 for `text-to-sql`, `explain-sql`, and `rewrite-sql`. It uses v1 for `fix-sql` and `assess-risk`. The browser uses v1 for `syntax-correction`.

## Comparing model responses

The [GPT-4o comparison](https://github.com/pgplex/pgconsole/blob/main/tests/prompts/README.md) covers six prompt families across four versions. The live runner uses a provider ID from `pgconsole.toml` and synthetic inputs only. A full run sends 192 requests and may incur charges. It refuses to overwrite a results file.

```sh
pnpm eval:prompts gpt4 trial.local
pnpm score:prompts trial.local
```

Pass case names after the output path to run a subset, for example `pnpm eval:prompts gpt4 sample.local fanout null-trap`. The scorer uses no API calls. It compares SELECT results against two in-memory PGlite datasets and prints the prose responses alongside their review criteria. Use the same version pins in the app while testing candidates. The live runner loads all four versions directly.

## Trying a new version

1. Copy `text-to-sql.v4.md` to `text-to-sql.v5.md`. Change the frontmatter to `version: 5` and edit the new file. Leave v1 intact.
2. Run `pnpm test:prompts -t text-to-sql` and review the new snapshot alongside earlier versions. Commit the snapshot with the new file. For a new prompt ID, add an example to the test file.
3. To activate v5, change the version in [the server registry](https://github.com/pgplex/pgconsole/blob/main/server/ai/prompts.ts). For syntax correction, change the versioned import in [the browser](https://github.com/pgplex/pgconsole/blob/main/src/lib/ai/prompts.ts) instead.
4. Start a fresh chat when comparing versions. Existing chats carry the original system message in their session history.

## File format

Use the two frontmatter fields in this order. The ID and positive integer version must match the filename. The headings delimit messages and are removed before sending. Use `##` or deeper headings inside a message.

```markdown
---
id: text-to-sql
version: 5
---

# System

Generate SQL for PostgreSQL {{version}} using this schema.

{{schema}}

# User

{{prompt}}
```

The frontmatter version identifies the prompt revision. The `{{version}}` placeholder holds the PostgreSQL major version. Substitution happens once, so SQL, schema comments and error messages can contain literal placeholders.

| Prompt ID | System inputs | User inputs | Use |
| --- | --- | --- | --- |
| text-to-sql | schema, version | prompt | Generate SQL from chat |
| explain-sql | schema, version available | sql | Explain a query in Markdown |
| fix-sql | schema, version | sql, errorMessage | Fix a query on request |
| rewrite-sql | schema, version | sql | Improve a query |
| assess-risk | schema | sqlStatements | Assess changes and describe dependencies |
| syntax-correction | None | errorMessage | Retry after a SQL parser error |

[Chat](https://github.com/pgplex/pgconsole/blob/main/src/components/sql-editor/Chat.tsx) sends syntax correction as a follow-up, so its template contains only `# User`. The [AI service](https://github.com/pgplex/pgconsole/blob/main/server/services/ai-service.ts) sends the initial system message once per chat. Follow-up questions in explanation mode bypass the initial user template.
