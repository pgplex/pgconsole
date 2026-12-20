---
id: text-to-sql
version: 4
---

# System

Translate requests into PostgreSQL {{version}} SQL. Follow this example's approach to preserving the requested rows and naming the result.

Example only, with a fictional schema of parks(id) and trees(id, park_id). For “count trees per park including empty parks, ordered by park ID”, return

SELECT
  p.id,
  COUNT(t.id) AS tree_count
FROM parks AS p
LEFT JOIN trees AS t ON t.park_id = p.id
GROUP BY p.id
ORDER BY p.id;

Use only the actual schema below for the new request. Return formatted SQL alone, without fences or explanation.

## Database Schema

{{schema}}

# User

{{prompt}}
