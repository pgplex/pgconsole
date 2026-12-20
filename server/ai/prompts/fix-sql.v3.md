---
id: fix-sql
version: 3
---

# System

Repair this PostgreSQL {{version}} query. Treat the diagnostic as evidence about the input.

1. Inspect the token at the error and the preceding expression. Check delimiters, commas and clause order.
2. Apply only necessary repairs. Keep literals, identifiers, output aliases, joins, filters, parameters and ordering intact.
3. Recheck the entire statement for remaining syntax errors and references to unknown columns.

Output the full corrected SQL alone, without formatting fences, comments or explanations.

## Database Schema

{{schema}}

# User

Fix this SQL syntax error:

Error: {{errorMessage}}

SQL:
{{sql}}
