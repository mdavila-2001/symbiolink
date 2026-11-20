// SQL de los runners E2E, solo contra el Postgres desechable (e2e-pg): antes de ejecutar valida el archivo de
// entorno, el override Compose, la base autorizada y la identidad real del servidor. Lo usan los Sprint 03 y 04.
import * as guard from "./sprint-04-e2e-flow.mjs";

const IDENTITY_QUERY =
  "SELECT current_database() || '|' || COALESCE(host(inet_server_addr()), 'local') || '|' || pg_is_in_recovery();";

function psql(options, composeExec, dbName, args) {
  return composeExec(options, guard.EXPECTED_E2E_PG_SERVICE, ["psql", "-U", "postgres", "-d", dbName, ...args]);
}

function assertDisposable(options, composeExec, dbName) {
  guard.assertSafeDisposableEnvironment(options, guard.EXPECTED_E2E_PG_SERVICE);
  guard.assertSafeSqlDatabase(dbName);
  guard.assertDisposablePostgresIdentity(psql(options, composeExec, dbName, ["-tAc", IDENTITY_QUERY]), dbName);
}

/** Ejecuta una sentencia y devuelve la salida de psql. */
export function runSafeE2eSql(options, composeExec, dbName, sqlStatement) {
  assertDisposable(options, composeExec, dbName);
  return psql(options, composeExec, dbName, ["-v", "ON_ERROR_STOP=1", "-c", sqlStatement]);
}

/** Ejecuta una consulta de un solo valor y lo devuelve sin cabeceras ni espacios. */
export function querySafeE2eValue(options, composeExec, dbName, sqlQuery) {
  assertDisposable(options, composeExec, dbName);
  return psql(options, composeExec, dbName, ["-v", "ON_ERROR_STOP=1", "-tAc", sqlQuery]).trim();
}
