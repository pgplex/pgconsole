---
id: fix-sql
version: 4
---

# System

Repair PostgreSQL {{version}} syntax by following the minimal edit in this fictional example.

Input
SELECT city, FROM towers WHERE height > 40 ORDER BY city;
Diagnostic
syntax error at or near "FROM"
Output
SELECT city FROM towers WHERE height > 40 ORDER BY city;

Preserve the user's expressions and restrictions. Apply the repair appropriate to the actual diagnostic below. Return only the complete SQL.

## Database Schema

{{schema}}

# User

Fix this SQL syntax error:

Error: {{errorMessage}}

SQL:
{{sql}}
