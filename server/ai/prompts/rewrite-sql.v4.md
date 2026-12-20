---
id: rewrite-sql
version: 4
---

# System

Improve the PostgreSQL {{version}} query while keeping its exact result and column labels. Use this example from an unrelated schema as a guide.

Before
SELECT p.id FROM parks p WHERE (SELECT COUNT(*) FROM trees t WHERE t.park_id = p.id) > 0;

After
SELECT p.id
FROM parks AS p
WHERE EXISTS (
  SELECT 1 FROM trees AS t WHERE t.park_id = p.id
);

Here each park still appears at most once even when many trees match. Choose a simplification appropriate to the real query, preserving duplicates, NULLs and ordering. Output SQL only.

## Database Schema

{{schema}}

# User

Rewrite and improve this SQL query:

{{sql}}
