#!/usr/bin/env node
// Orquestador local de SymbioLink (9 servicios Docker + MongoDB rs0 + Postgres + MinIO + semillas).
// Uso: node infra/scripts/local-stack.mjs <up|seed|verify|down|status>
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
export const SCRIPTS_DIR = fileURLToPath(new URL("./", import.meta.url));
export const ENV_FILE = "infra/docker/e2e.env";
export const BASE_COMPOSE_FILE = "infra/docker/docker-compose.yml";
export const E2E_COMPOSE_FILE = "infra/docker/docker-compose.e2e.yml";
export const PROFILE_APPS = "apps";
export const SPRINT_RUNNERS = Object.freeze([
  "verify-sprint-01-e2e.mjs",
  "verify-sprint-02-e2e.mjs",
  "verify-sprint-03-e2e.mjs",
  "verify-sprint-04-e2e.mjs",
  "verify-sprint-05-e2e.mjs",
]);

const DOCKER_BIN = "docker";
const WSL_BIN = "wsl";
const NODE_BIN = process.execPath;
const KEYS_DIR = join(ROOT_DIR, "keys");
const PRIVATE_KEY_PATH = join(KEYS_DIR, "private.key");
const PUBLIC_KEY_PATH = join(KEYS_DIR, "public.key");
const VALID_ACTIONS = new Set(["up", "seed", "verify", "down", "status"]);
const ENV_LINE_PATTERN = /^([A-Z][A-Z0-9_]*)=(.*)$/;
const WIN_DRIVE_PATTERN = /^([A-Za-z]):[\\/](.*)$/;
const WSL_NODE_BOOTSTRAP =
  'export PATH="$HOME/.local/share/mise/shims:$HOME/.local/share/mise/installs/node/latest/bin:$PATH"; command -v node >/dev/null 2>&1 || PATH="$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | tail -n1):$PATH"; cd "$1" && exec node "$2"';

export function parseAction(argv) {
  const action = argv[0] ?? "status";
  if (argv.length > 1 || !VALID_ACTIONS.has(action)) {
    throw new Error(`Accion invalida: usa up | seed | verify | down | status (recibido: ${argv.join(" ")})`);
  }
  return action;
}

export function buildComposeArgs(extraArgs) {
  return [
    "compose",
    "--env-file",
    ENV_FILE,
    "-f",
    BASE_COMPOSE_FILE,
    "-f",
    E2E_COMPOSE_FILE,
    "--profile",
    PROFILE_APPS,
    ...extraArgs,
  ];
}

export function defaultProbe(bin, args) {
  return spawnSync(bin, args, { cwd: ROOT_DIR, stdio: "ignore" }).status === 0;
}

export function resolveDockerInvocation(platform = process.platform, probe = defaultProbe) {
  if (probe(DOCKER_BIN, ["version", "--format", "{{.Server.Version}}"])) {
    return { command: DOCKER_BIN, prefixArgs: [] };
  }
  if (platform === "win32" && probe(WSL_BIN, [DOCKER_BIN, "version", "--format", "{{.Server.Version}}"])) {
    return { command: WSL_BIN, prefixArgs: [DOCKER_BIN] };
  }
  throw new Error("Docker no responde en el host ni en WSL2. Inicia Docker antes de continuar.");
}

export function findAvailableRunners(scriptsDir = SCRIPTS_DIR, existsFn = existsSync) {
  return SPRINT_RUNNERS.filter((name) => existsFn(join(scriptsDir, name)));
}

export function parseEnvText(rawText) {
  const entries = {};
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.startsWith("#") ? undefined : ENV_LINE_PATTERN.exec(line);
    if (match) {
      entries[match[1]] = match[2];
    }
  }
  return entries;
}

export function loadE2eEnv(rootDir = ROOT_DIR) {
  const envPath = join(rootDir, ENV_FILE);
  return existsSync(envPath) ? parseEnvText(readFileSync(envPath, "utf8")) : {};
}

function runCommand(command, args, capture = false) {
  const options = { cwd: ROOT_DIR, encoding: "utf8", stdio: capture ? "pipe" : "inherit" };
  const result = spawnSync(command, args, options);
  if (result.status !== 0) {
    const detail = capture ? (result.stderr ?? "").trim() : `codigo ${result.status ?? 1}`;
    throw new Error(`Fallo '${command} ${args.join(" ")}': ${detail}`);
  }
  return capture ? (result.stdout ?? "").trim() : "";
}

export function runCompose(extraArgs, capture = false) {
  const invocation = resolveDockerInvocation();
  return runCommand(invocation.command, [...invocation.prefixArgs, ...buildComposeArgs(extraArgs)], capture);
}

function ensureJwtKeys() {
  if (existsSync(PRIVATE_KEY_PATH) && existsSync(PUBLIC_KEY_PATH)) {
    return;
  }
  runCommand(NODE_BIN, [join(SCRIPTS_DIR, "generate-jwt-keys.mjs")]);
}

export function toWslPath(winOrPosixPath) {
  const normalized = String(winOrPosixPath);
  const match = WIN_DRIVE_PATTERN.exec(normalized);
  if (!match) {
    return normalized.replaceAll("\\", "/");
  }
  return `/mnt/${match[1].toLowerCase()}/${match[2].replaceAll("\\", "/")}`;
}

export function buildRunnerInvocation(dockerInvocation, runnerPath, rootDir = ROOT_DIR) {
  if (dockerInvocation.command !== WSL_BIN) {
    return { command: NODE_BIN, args: [runnerPath] };
  }
  return {
    command: WSL_BIN,
    args: ["-e", "bash", "-lc", WSL_NODE_BOOTSTRAP, "--", toWslPath(rootDir), toWslPath(runnerPath)],
  };
}

function runVerifySuite() {
  runCommand(NODE_BIN, [join(SCRIPTS_DIR, "check-infra-guardrails.mjs")]);
  const dockerInvocation = resolveDockerInvocation();
  for (const runner of findAvailableRunners()) {
    console.log(`\n=== Ejecutando ${runner} ===`);
    const invocation = buildRunnerInvocation(dockerInvocation, join(SCRIPTS_DIR, runner));
    runCommand(invocation.command, invocation.args);
  }
}

const ACTION_HANDLERS = Object.freeze({
  up: () => {
    ensureJwtKeys();
    runCompose(["up", "-d", "--build", "--wait"]);
  },
  seed: () => runCommand(NODE_BIN, [join(SCRIPTS_DIR, "seed-local-dev.mjs")]),
  verify: runVerifySuite,
  down: () => runCompose(["down", "-v", "--remove-orphans"]),
  status: () => runCompose(["ps"]),
});

function isMainModule() {
  return process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
}

if (isMainModule()) {
  try {
    ACTION_HANDLERS[parseAction(process.argv.slice(2))]();
  } catch (error) {
    console.error(String(error.message ?? error));
    process.exitCode = 1;
  }
}
