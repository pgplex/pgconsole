# Splitting pgconsole.toml across files

**Status** — Accepted

## Decision

Add a top-level `include` list to the file passed to `--config`. Read the root
file first, then the listed files in order. Combine their contents and validate
the result once. A later file cannot override an earlier setting.

**V1 supports one level of includes.** The root file can list files in
subdirectories such as `connections/production.toml`. An included file
cannot include another file.

This lets a team keep connection inventories, users and access rules in
separate files while running one pgconsole instance. Moving an entry between
files should have the same effect as moving it within a single file. Everyone
who can edit an included file must be trusted to edit the whole configuration.
A file can grant access or define a `password_command`.

## Example

Start pgconsole with `pgconsole --config /etc/pgconsole/pgconsole.toml`. Place
`include` before the first table header so it belongs to the TOML root. The
example uses placeholder credentials.

**`pgconsole.toml`**

```toml
include = ["access.toml", "connections/production.toml", "connections/staging.toml"]

[auth]
jwt_secret = "replace-with-a-random-secret-before-use"

[[users]]
email = "admin@example.com"
password = "replace-admin-password"
owner = true
```

**`access.toml`**

```toml
[[users]]
email = "analyst@example.com"
password = "replace-analyst-password"

[[iam]]
connection = "*"
members = ["user:admin@example.com"]
permissions = ["*"]

[[iam]]
connection = "prod"
members = ["user:analyst@example.com"]
permissions = ["read"]
```

**`connections/production.toml`**

```toml
[[connections]]
id = "prod"
name = "Production"
host = "prod.example.com"
databases = ["store"]
username = "reporting"
```

**`connections/staging.toml`**

```toml
[[connections]]
id = "staging"
name = "Staging"
host = "staging.example.com"
databases = ["store"]
username = "reporting"
```

The merged configuration contains two users, two IAM rules and two
connections, ordered `prod` then `staging`. The administrator has all permissions
on both. The analyst can read production and has no access to staging.
The reference to `prod` works even though `access.toml` appears first.

## File resolution

- Only the root file can declare `include`. Its value must be an array of
  nonempty path strings. An empty list has the same effect as omitting it.
- Resolve paths relative to the directory of the root path supplied to
  `--config`, regardless of the process working directory. Other settings,
  including command arguments, keep their existing path semantics.
- Accept explicit relative paths to regular files inside that directory tree.
  Check both the normalized path and the resolved symlink target. Reject
  absolute paths, escapes, missing or unreadable files, and repeated canonical
  paths, including the root itself.
- Parse each file independently. Each fragment must be valid TOML, but it
  can rely on definitions in other files.
- No globs, directory scans, optional files, remote URLs or live reload in v1.
  Restart pgconsole to pick up changes.

## Merge rules

| TOML section | Behavior across files |
| --- | --- |
| `[[connections]]`, `[[labels]]`, `[[groups]]`, `[[agents]]` | Append complete entries. IDs must be unique within each section. Agent tokens must also be unique. |
| `[[users]]` | Append users. Reject duplicate emails using the existing email comparison. |
| `[[iam]]` | Append every rule. Matching rules continue to grant the union of their permissions. |
| `[[ai.providers]]`, `[[auth.providers]]` | Append providers. Reject duplicate AI provider IDs. Two files cannot register the same auth provider type. |
| `[general]`, `[general.banner]`, `[general.audit]`, `[branding]`, `[auth]`, `[ai]` | Combine distinct keys recursively. Reject a second definition of the same setting, even if the values match. |

For example, one file may set `general.external_url` and another may set
`general.audit.retention_days`. Two definitions of `general.external_url` fail.
A value and a table at the same path also conflict. For instance, a fragment
cannot replace the table at `general.banner` with a string.

Only the listed arrays of tables append. Arrays such as `databases`, `members`,
`permissions` and `password_command` belong to one entry. Repeating `prod` to add
a database is a duplicate connection error. Edit the original entry instead.

Preserve declaration order inside each file. If no user has `owner = true`,
the existing fallback selects the first user in the combined list. Set an
explicit owner before reorganizing users so a change in order cannot transfer
ownership.

## Startup and failure handling

1. In [the config loader](../server/lib/config.ts), separate parsing from
   validation. Parse the root, extract `include`, and parse each listed file.
   If `include` appears inside a root-file table, explain that it belongs above
   the first header. Reject any `include` in a fragment before following it.
   Reject a fragment that is empty or contains only comments
   so a blank mount cannot silently remove a set of rules.
2. Merge parsed values using the rules above. Track the source file and local
   entry number for each appended entry, and the source file for each scalar.
   Keep this metadata separate from runtime configuration.
3. Run the existing validation, reference checks and defaults once on the
   merged document. Publish the configuration only after all checks pass.
   On failure, exit before testing connections or accepting requests.

A missing access file must stop startup. Skipping it could leave zero IAM
rules, which [grants full access](../server/lib/iam.ts). A valid configuration
with no IAM rules retains the existing behavior and startup warning.

Errors identify the offending file. Conflicts name both sources. Keep TOML
line and column numbers local to the file. Omit source excerpts, secret values,
tokens and command arguments.

```text
pgconsole.toml include entry 2 could not read connections/production.toml
connections/production.toml cannot declare include. List the files directly in pgconsole.toml.
Duplicate connection id "prod" in connections/staging.toml and connections/production.toml
Duplicate setting "auth.jwt_secret" in access.toml and pgconsole.toml
access.toml [[iam]] entry 2 references unknown connection "prod"
access.toml has invalid TOML at line 8, column 12
```

## Deployment and compatibility

- Existing single-file configurations without the directive keep their
  current behavior. Demo mode stays unchanged.
- `PGCONSOLE_CONFIG` contains inline TOML. Reject `include` in this mode before
  reading any files. Direct CLI use keeps `--config` precedence.
- The [Docker entrypoint](../docker-entrypoint.sh) passes inline TOML directly
  to the server. The environment variable keeps its precedence over the
  mounted file. For split deployments,
  mount the root at `/etc/pgconsole.toml` and its fragments at their corresponding
  paths under `/etc`. Leave `PGCONSOLE_CONFIG` unset.
- Upgrade every instance before splitting files. Earlier versions can ignore
  `include` and start with only the root settings. Restore the complete
  single-file configuration before rolling back the binary.

## Acceptance tests

- Compare the example with an equivalent single file using the real config
  getters and IAM checks. Verify connection order, user ownership and effective
  permissions. Run from a different working directory.
- Test forward references, the implicit owner fallback, providers split across
  files, disjoint settings, duplicate identities, repeated settings and
  incompatible value types.
- Exercise invalid paths, symlink aliases and escapes, self-inclusion, nested
  includes, misplaced directives, missing or blank files and invalid TOML. Check
  error provenance and confirm fixture secrets never appear in diagnostics.
- Cover file, inline, Docker and demo startup. Verify that a failed load
  publishes no partial configuration and starts no connection tests.
