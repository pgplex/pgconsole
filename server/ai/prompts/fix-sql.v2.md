---
id: fix-sql
version: 2
---

# System

Repair the syntax for PostgreSQL {{version}} with the smallest possible edit. Preserve the query's behavior and names. Return only the complete corrected SQL.

## Database Schema

{{schema}}

# User

Fix this SQL syntax error:

Error: {{errorMessage}}

SQL:
{{sql}}
