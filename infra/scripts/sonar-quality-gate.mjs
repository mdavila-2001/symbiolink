#!/usr/bin/env node
// Crea o actualiza (de forma idempotente) el Quality Gate "SymbioLink" en un servidor SonarQube y lo deja
// como predeterminado. Las condiciones son las de la regla 06 más la cobertura: asi el criterio vive en el
// repositorio y no en el triaje de un servidor concreto.
//
//   SONAR_HOST_URL=http://localhost:9000 SONAR_TOKEN=<token> node infra/scripts/sonar-quality-gate.mjs
import { pathToFileURL } from "node:url";

export const GATE_NAME = "SymbioLink";
export const MIN_COVERAGE_PERCENT = 80;
export const MAX_DUPLICATION_PERCENT = 3;
const RATING_A = 1;
const FULLY_REVIEWED_PERCENT = 100;

/** `op` sigue la API de SonarQube: LT = falla si el valor es menor que `error`, GT = falla si es mayor. */
export function buildConditions() {
  return [
    { metric: "coverage", op: "LT", error: MIN_COVERAGE_PERCENT },
    { metric: "duplicated_lines_density", op: "GT", error: MAX_DUPLICATION_PERCENT },
    { metric: "reliability_rating", op: "GT", error: RATING_A },
    { metric: "security_rating", op: "GT", error: RATING_A },
    { metric: "sqale_rating", op: "GT", error: RATING_A },
    { metric: "security_hotspots_reviewed", op: "LT", error: FULLY_REVIEWED_PERCENT },
  ];
}

export function readSettings(env) {
  const host = (env.SONAR_HOST_URL ?? "").replace(/\/+$/, "");
  const token = env.SONAR_TOKEN ?? "";
  if (host.length === 0 || token.length === 0) {
    throw new Error("Define SONAR_HOST_URL y SONAR_TOKEN (el token nunca va en el repositorio).");
  }
  return { host, authorization: `Basic ${Buffer.from(`${token}:`).toString("base64")}` };
}

async function call(settings, method, path, params = {}) {
  const query = new URLSearchParams(params).toString();
  const response = await fetch(`${settings.host}${path}${method === "GET" ? `?${query}` : ""}`, {
    method,
    headers: {
      authorization: settings.authorization,
      ...(method === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}),
    },
    body: method === "POST" ? query : undefined,
  });
  if (!response.ok) {
    throw new Error(`${method} ${path} -> HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  return response.status === 204 ? undefined : response.json().catch(() => undefined);
}

export async function applyQualityGate(settings) {
  const existing = await fetch(`${settings.host}/api/qualitygates/show?name=${GATE_NAME}`, {
    headers: { authorization: settings.authorization },
  });
  if (existing.status === 404) {
    await call(settings, "POST", "/api/qualitygates/create", { name: GATE_NAME });
  } else if (existing.ok) {
    for (const condition of (await existing.json()).conditions ?? []) {
      await call(settings, "POST", "/api/qualitygates/delete_condition", { id: condition.id });
    }
  } else {
    throw new Error(`GET /api/qualitygates/show -> HTTP ${existing.status}`);
  }
  for (const condition of buildConditions()) {
    await call(settings, "POST", "/api/qualitygates/create_condition", {
      gateName: GATE_NAME,
      metric: condition.metric,
      op: condition.op,
      error: String(condition.error),
    });
  }
  await call(settings, "POST", "/api/qualitygates/set_as_default", { name: GATE_NAME });
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try {
    await applyQualityGate(readSettings(process.env));
    console.log(`Quality Gate "${GATE_NAME}" aplicado con ${buildConditions().length} condiciones y marcado como predeterminado.`);
  } catch (error) {
    console.error(String(error.message ?? error));
    process.exitCode = 1;
  }
}
