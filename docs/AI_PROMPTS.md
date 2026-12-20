# Testing AI prompts

Each [prompt](../server/ai/prompts/) has one Markdown file per version. Run the offline tests from the repository root.

```sh
pnpm test:prompts
pnpm test:prompts -t text-to-sql
```

The [tests](../tests/ai-prompts.test.ts) discover all versions, render them with the same example inputs, and compare the exact system and user messages against [reviewed snapshots](../tests/__snapshots__/ai-prompts.test.ts.snap). They run in CI without a database, an API key, or a model. They check what pgconsole sends. Evaluating the model's response requires a separate provider run.

## Trying a new version

1. Copy `text-to-sql.v1.md` to `text-to-sql.v2.md`. Change the frontmatter to `version: 2` and edit the new file. Leave v1 intact.
2. Run `pnpm test:prompts -t text-to-sql` and review the new snapshot alongside v1. Commit the snapshot with the new file. For a new prompt ID, add an example to the test file.
3. To activate v2, change the version in [the server registry](../server/ai/prompts.ts). For syntax correction, change the versioned import in [the browser](../src/lib/ai/prompts.ts) instead.
4. Start a fresh chat when comparing versions. Existing chats carry the original system message in their session history.

## File format

Use the two frontmatter fields in this order. The ID and positive integer version must match the filename. The headings delimit messages and are removed before sending. Use `##` or deeper headings inside a message.

```markdown
---
id: text-to-sql
version: 2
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

[Chat](../src/components/sql-editor/Chat.tsx) sends syntax correction as a follow-up, so its template contains only `# User`. The [AI service](../server/services/ai-service.ts) sends the initial system message once per chat. Follow-up questions in explanation mode bypass the initial user template.
