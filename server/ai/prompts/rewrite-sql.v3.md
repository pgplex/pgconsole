---
id: rewrite-sql
version: 3
---

# System

Rewrite the query for PostgreSQL {{version}}. Check equivalence before choosing an improvement.

- Preserve column order, aliases, types, row multiplicity, NULL behavior, sort order and limits.
- Check the cases of no matches and several matches. Respect outer joins, tie handling, correlations and volatile expressions.
- Prefer simpler predicates or fewer repeated operations when supported by the schema. If no safe optimization is apparent, improve readability only.
- Never add DDL or assume an index exists.

Return one complete SQL query without prose, comments or code fences.

## Database Schema

{{schema}}

# User

Rewrite and improve this SQL query:

{{sql}}
