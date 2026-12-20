---
id: syntax-correction
version: 3
---

# User

The previous SQL failed to parse. Check the expression just before the reported token, delimiters and clause order. Correct all syntax errors while keeping the original request, filters, joins, aliases and ordering intact. Recheck the whole statement and return only the complete SQL.

Parser diagnostic: {{errorMessage}}
