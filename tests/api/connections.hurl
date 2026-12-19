# Connection API Tests
# Tests for connection.v1.ConnectionService read operations
# (Connections are configured via pgconsole.toml, not via API)
#
# Run: pnpm test:api

# Discovery is authenticated before any names are returned.
POST http://localhost:9876/connection.v1.ConnectionService/ListDatabases
Content-Type: application/json
{"connectionId": "test-multi"}

HTTP 401

# ============================================================
# 1. AUTHENTICATE
# ============================================================
POST http://localhost:9876/api/auth/login
Content-Type: application/json
{
  "email": "test@example.com",
  "password": "testpassword"
}

HTTP 200
[Captures]
session_cookie: header "set-cookie" regex "pgconsole_token=([^;]+)"

# ============================================================
# 2. LIST CONNECTIONS
# ============================================================
POST http://localhost:9876/connection.v1.ConnectionService/ListConnections
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{}

HTTP 200

# ============================================================
# 3. GET CONNECTION
# ============================================================
POST http://localhost:9876/connection.v1.ConnectionService/GetConnection
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{
  "id": "test-conn"
}

HTTP 200
[Asserts]
jsonpath "$.connection.id" == "test-conn"
jsonpath "$.connection.name" == "Test Connection"
jsonpath "$.connection.host" == "localhost"
jsonpath "$.connection.port" == 5432
jsonpath "$.connection.database" == "postgres"

# An explicit list needs no live PostgreSQL connection.
POST http://localhost:9876/connection.v1.ConnectionService/GetConnection
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{"id": "test-multi"}

HTTP 200
[Asserts]
jsonpath "$.connection.database" == "billing"
jsonpath "$.connection.multiDatabase" == true

POST http://localhost:9876/connection.v1.ConnectionService/ListDatabases
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{"connectionId": "test-multi"}

HTTP 200
[Asserts]
jsonpath "$.databases[0]" == "crm"
jsonpath "$.databases[1]" == "billing"
jsonpath "$.databases" count == 2

# Reject direct requests outside both single and multi-database configurations.
POST http://localhost:9876/query.v1.QueryService/GetSchemas
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{"connectionId": "test-conn", "database": "billing"}

HTTP 403
[Asserts]
jsonpath "$.code" == "permission_denied"

POST http://localhost:9876/ai.v1.AIService/RefreshSchemaCache
Content-Type: application/json
Cookie: pgconsole_token={{session_cookie}}
{"connectionId": "test-multi", "database": "postgres"}

HTTP 403
[Asserts]
jsonpath "$.code" == "permission_denied"

# A signed-in user without a grant cannot discover database names.
POST http://localhost:9876/api/auth/login
Content-Type: application/json
{"email": "unassigned@example.com", "password": "testpassword"}

HTTP 200
[Captures]
unassigned: header "set-cookie" regex "pgconsole_token=([^;]+)"

POST http://localhost:9876/connection.v1.ConnectionService/ListDatabases
Content-Type: application/json
Cookie: pgconsole_token={{unassigned}}
{"connectionId": "test-multi"}

HTTP 404
[Asserts]
jsonpath "$.code" == "not_found"
