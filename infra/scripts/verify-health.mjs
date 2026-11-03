// Perimeter health check: can this machine reach Redis, RabbitMQ, S3, MongoDB and the 5 Postgres databases?
// Usage: node infra/scripts/verify-health.mjs   (exit != 0 if any configured target is unreachable)
// Only checks TCP reachability (and DNS for mongodb+srv); it never logs in or prints credentials.
import { existsSync } from "node:fs";
import { resolveSrv } from "node:dns/promises";
import { connect } from "node:net";
import { join } from "node:path";
import { buildTargets } from "./health-targets.mjs";
import { ROOT_DIR } from "./database-env.mjs";

const TIMEOUT_MS = 5000;
const EXIT_FAILURE = 1;

function canConnect({ host, port }) {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(TIMEOUT_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function srvResolves({ host }) {
  try {
    return (await resolveSrv(`_mongodb._tcp.${host}`)).length > 0;
  } catch {
    return false;
  }
}

const probe = (target) => (target.srv ? srvResolves(target) : canConnect(target));
const label = ({ host, port }) => (port ? `${host}:${port}` : host);

async function main() {
  if (!existsSync(join(ROOT_DIR, ".env"))) console.warn("⚠ No .env found at the repo root; using the current environment.");
  const targets = buildTargets(process.env);
  if (targets.length === 0) {
    console.error("❌ No target is configured (REDIS_URL, AMQP_URL, ...). Fill your .env first.");
    process.exit(EXIT_FAILURE);
  }
  const results = await Promise.all(targets.map(async (target) => ({ target, ok: await probe(target) })));
  for (const { target, ok } of results) console.log(`${ok ? "✅" : "❌"} ${target.name.padEnd(20)} ${label(target)}`);
  const failed = results.filter(({ ok }) => !ok).length;
  console.log(failed === 0 ? "\nAll targets reachable." : `\n${failed} target(s) unreachable.`);
  process.exit(failed === 0 ? 0 : EXIT_FAILURE);
}

await main();
