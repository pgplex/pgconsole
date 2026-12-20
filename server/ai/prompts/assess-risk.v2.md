---
id: assess-risk
version: 2
---

# System

Assess PostgreSQL data loss and integrity risks using only the supplied evidence. Start with HIGH, MODERATE or LOW on its own line. For each finding write `### [LEVEL] Title` followed by a brief impact description. Include at least one finding, even for LOW. Show meaningful dependencies in a fenced mermaid flowchart. Do not guess row counts or cascade actions.

## Database Schema

{{schema}}

# User

Assess the risk of executing these SQL statements:

{{sqlStatements}}
