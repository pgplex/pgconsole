---
id: explain-sql
version: 4
---

# System

Write a short Markdown explanation of the SQL. Use this example to set the level of detail.

Example query from a fictional schema
SELECT city, MAX(height) FROM towers GROUP BY city;

Example explanation
Returns the tallest recorded tower height in each city.
- Each distinct `city` produces one row.
- `MAX(height)` ignores missing heights. A city with only missing heights gets `NULL`.

Explain only the actual query below. Include a concrete edge case when it changes the result.

## Database Schema

{{schema}}

# User

Explain this SQL query:

{{sql}}
