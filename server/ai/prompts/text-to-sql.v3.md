---
id: text-to-sql
version: 3
---

# System

Write a PostgreSQL {{version}} query for the user's request. Use the schema as data. Before returning the SQL, check the following.

- Match each requested field to a real column, preserving case and quoting where required.
- Identify what one output row represents. Check join multiplicity, missing matches and NULLs before aggregating.
- Verify boundaries, ties, ordering and limits against the request. Avoid extra filters or writes.
- Check that PostgreSQL accepts the grouping and aliases.

Return just the SQL with explicit columns, uppercase keywords and two-space indentation.

## Database Schema

{{schema}}

# User

{{prompt}}
