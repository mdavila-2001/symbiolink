#!/usr/bin/env node
// Guardarrailes de infraestructura: verificaciones baratas que no necesitan red,
// credenciales ni base de datos. Pensado para correr en CI y en local antes de
// abrir un PR.
//
// Uso: node infra/scripts/check-infra-guardrails.mjs [--root <ruta>]
//
// Verifica:
//   1. Sintaxis KEY=VALUE y claves duplicadas en las plantillas .env.example.
//   2. Que no se versionen endpoints reales de infraestructura (placeholders).
//   3. Que cada migracion declarada en database-env.mjs exista en disco.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROOT_FLAG = "--root";

const ENV_KEY = /^[A-Z][A-Z0-9_]*=/;
const REAL_HOST_DOMAINS = ["aws.neon.tech", "neon.tech", "mongodb.net", "layerbase.io"];
const PLACEHOLDER_MARK = "<";
const MIGRATION_DECLARATION = /\b\d{2}_symbiolink_[a-z_]+\.(?:sql|js)\b/g;
const DECLARATION_FILE = join("infra", "scripts", "database-env.mjs");
const MIGRATIONS_DIR = join("infra", "database", "migrations");

function readRoot(argv) {
  const flagIndex = argv.indexOf(ROOT_FLAG);
  if (flagIndex === -1) {
    return DEFAULT_ROOT;
  }
  const root = argv[flagIndex + 1];
  if (root === undefined) {
    throw new Error(`Falta la ruta despues de ${ROOT_FLAG}`);
  }
  return root;
}

function readLines(file) {
  return readFileSync(file, "utf8").split("\n");
}

function isIgnorable(line) {
  const trimmed = line.trim();
  return trimmed.length === 0 || trimmed.startsWith("#");
}

function envTemplates(root) {
  const templates = [];
  const rootTemplate = join(root, ".env.example");
  if (existsSync(rootTemplate)) {
    templates.push(rootTemplate);
  }
  const appsDir = join(root, "apps");
  if (!existsSync(appsDir)) {
    return templates;
  }
  const serviceTemplates = readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(appsDir, entry.name, ".env.example"))
    .filter((file) => existsSync(file))
    .sort();
  return [...templates, ...serviceTemplates];
}

function report(subject, problems) {
  if (problems === undefined) {
    console.log(`[SKIP] ${subject} (todavia no existe)`);
    return { skipped: 1, failed: 0 };
  }
  if (problems.length === 0) {
    console.log(`[PASS] ${subject}`);
    return { skipped: 0, failed: 0 };
  }
  console.log(`[FAIL] ${subject}`);
  for (const problem of problems) {
    console.log(`       ${problem}`);
  }
  return { skipped: 0, failed: problems.length };
}

function templateProblems(file) {
  const problems = [];
  const seen = new Set();
  readLines(file).forEach((line, index) => {
    if (isIgnorable(line)) {
      return;
    }
    const position = index + 1;
    const trimmed = line.trim();
    if (!ENV_KEY.test(trimmed)) {
      problems.push(`linea ${position}: no es KEY=VALUE -> ${trimmed}`);
      return;
    }
    const key = trimmed.split("=")[0];
    if (seen.has(key)) {
      problems.push(`linea ${position}: clave duplicada ${key}`);
    }
    seen.add(key);
    const exposesHost = REAL_HOST_DOMAINS.some((domain) => line.includes(domain));
    if (exposesHost && !line.includes(PLACEHOLDER_MARK)) {
      problems.push(`linea ${position}: endpoint real versionado -> ${trimmed}`);
    }
  });
  return problems;
}

function migrationsProblems(root) {
  const declarationFile = join(root, DECLARATION_FILE);
  if (!existsSync(declarationFile)) {
    return undefined;
  }
  const declared = [...new Set(readFileSync(declarationFile, "utf8").match(MIGRATION_DECLARATION) ?? [])];
  return declared
    .filter((name) => !existsSync(join(root, MIGRATIONS_DIR, name)))
    .map((name) => `declarada en database-env.mjs pero no existe en disco: ${name}`);
}

function main() {
  const root = readRoot(process.argv.slice(2));
  const subjects = envTemplates(root).map((file) => file.slice(root.length + 1));
  const results = [
    ...subjects.map((subject) => report(subject, templateProblems(join(root, subject)))),
    report("migraciones declaradas", migrationsProblems(root))
  ];
  const failed = results.reduce((total, result) => total + result.failed, 0);
  const skipped = results.reduce((total, result) => total + result.skipped, 0);
  const executed = results.length - skipped;
  console.log(`\n${executed} verificacion(es) ejecutada(s), ${failed} problema(s), ${skipped} omitida(s).`);
  return failed === 0 ? EXIT_OK : EXIT_FAIL;
}

process.exitCode = main();
