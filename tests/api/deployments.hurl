# Deployment hostnames are only available with a session when auth is enabled.
GET http://localhost:9876/api/setting
HTTP 200
[Asserts]
jsonpath "$.deployments" not exists

GET http://localhost:9876/api/auth/session
HTTP 200
[Asserts]
jsonpath "$.deployments" not exists

POST http://localhost:9876/api/auth/login
Content-Type: application/json
{"email": "test@example.com", "password": "testpassword"}
HTTP 200
[Captures]
session_cookie: header "set-cookie" regex "pgconsole_token=([^;]+)"

GET http://localhost:9876/api/auth/session
Cookie: pgconsole_token={{session_cookie}}
HTTP 200
[Asserts]
jsonpath "$.deployments[0].name" == "Staging"
jsonpath "$.deployments[0].url" == "https://staging.example.com"
jsonpath "$.deployments[0].color" == "#e90"
