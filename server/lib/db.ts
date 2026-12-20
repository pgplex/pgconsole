import { Code, ConnectError } from "@connectrpc/connect";
import postgres from "postgres";
import { passwordResolver, type PasswordCommand } from "./password-command";
import { getConnectionById, type ConnectionConfig } from "./config";

export interface ConnectionDetails {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string | undefined;
  passwordCommand?: PasswordCommand;
  sslMode: ConnectionConfig["ssl_mode"];
  sslContext?: ConnectionConfig["sslContext"];
  lockTimeout?: string;
  statementTimeout?: string;
}

export function isMultiDatabase(conn: ConnectionConfig): boolean {
  return conn.databases === "*" || conn.databases.length > 1;
}

export function getConnectionDetails({ connectionId, database }: {
  connectionId: string;
  database?: string;
}): ConnectionDetails {
  const conn = getConnectionById(connectionId);
  if (!conn) throw new ConnectError("Connection not found", Code.NotFound);
  const target = database === undefined ? conn.default_database : database;
  if (typeof target !== "string" || !target.trim() || target === "*" || target.includes("\0")) {
    throw new ConnectError("Invalid database name", Code.InvalidArgument);
  }
  if (conn.databases !== "*" && !conn.databases.includes(target)) {
    throw new ConnectError("Database not allowed on this connection", Code.PermissionDenied);
  }
  return {
    host: conn.host,
    port: conn.port,
    database: target,
    username: conn.username,
    password: conn.password,
    passwordCommand: conn.password_command,
    sslMode: conn.ssl_mode,
    sslContext: conn.sslContext,
    lockTimeout: conn.lock_timeout,
    statementTimeout: conn.statement_timeout,
  };
}

export function formatAppName(appUser?: string): string {
  if (!appUser) return "pgconsole";
  // PostgreSQL application_name has a 63 character limit
  const maxUserLen = 63 - "pgconsole/".length;
  const truncated = appUser.length > maxUserLen ? appUser.slice(0, maxUserLen) : appUser;
  return `pgconsole/${truncated}`;
}

export async function createClient(details: ConnectionDetails, appUser?: string) {
  // Resolve before creating the driver. Postgres.js 3.4.8 drops rejected password callbacks.
  const resolver = details.passwordCommand && passwordResolver(details.passwordCommand);
  const credential = await resolver?.get();
  // PostgreSQL accepts duration strings such as "5s" as startup parameters.
  const connection: Record<string, string> = { application_name: formatAppName(appUser) };
  if (details.lockTimeout) connection.lock_timeout = details.lockTimeout;
  if (details.statementTimeout) connection.statement_timeout = details.statementTimeout;
  const sql = postgres({
    host: details.host,
    port: details.port,
    database: details.database,
    username: details.username,
    password: credential?.password ?? details.password,
    // Postgres.js omits SNI for IP addresses. Supply the host for Node's
    // identity check even when connecting to a literal IP.
    ssl: details.sslContext
      ? { secureContext: details.sslContext, host: details.host, rejectUnauthorized: true }
      : details.sslMode === "disable" ? false : details.sslMode,
    connect_timeout: 10,
    max: 1,
    onnotice: () => {},
    connection,
  });

  return {
    sql,
    onError(error: unknown) {
      if (credential) resolver?.onError(credential.generation, error);
    },
  };
}

export type Client = Awaited<ReturnType<typeof createClient>>;

export async function withConnection<T>(
  details: ConnectionDetails,
  fn: (sql: Client["sql"]) => Promise<T>,
  appUser?: string
): Promise<T> {
  const client = await createClient(details, appUser);
  try {
    return await fn(client.sql);
  } catch (error) {
    client.onError(error);
    throw error;
  } finally {
    await client.sql.end();
  }
}

// The caller checks IAM on the configured ID before listing any database names.
export async function listDatabases(connectionId: string, appUser?: string): Promise<string[]> {
  const conn = getConnectionById(connectionId);
  if (!conn) throw new ConnectError("Connection not found", Code.NotFound);
  if (conn.databases !== "*") return conn.databases;

  return withConnection(getConnectionDetails({ connectionId }), async (sql) => {
    const rows = await sql<{ datname: string }[]>`
      SELECT datname
      FROM pg_catalog.pg_database
      WHERE datallowconn AND datconnlimit <> -2
        AND pg_catalog.has_database_privilege(oid, 'CONNECT')
      ORDER BY datname
    `;
    return rows.map(row => row.datname);
  }, appUser);
}
