#!/usr/bin/env node
// Verificador rapido (nivel Unit + Lint + Typecheck) para los 9 servicios en paralelo.
// No levanta Docker ni Testcontainers; ideal para validar cada cambio en segundos antes de commit/PR.
// Uso: node infra/scripts/verify-fast.mjs [--concurrency 4] [--service ms-identity]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, posix, win32 } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT_DIR = fileURLToPath(new URL("../../", import.meta.url));
const APPS_DIR = join(ROOT_DIR, "apps");
const DEFAULT_CONCURRENCY = 4;
const MS_PER_SECOND = 1000;
const STATUS_PASS = "PASS";
const STATUS_FAIL = "FAIL";
const SERVICE_WEB = "web-client";
const SERVICE_GATEWAY = "api-gateway";
const SERVICE_TEMPLATE = "ms-template";
const SERVICE_ANALYTICS = "ms-analytics";
const SERVICE_IDENTITY = "ms-identity";
const SERVICE_PROFILE = "ms-profile";
const SERVICE_PAYMENT = "ms-payment";
const SERVICE_PLAN = "ms-plan";
const SERVICE_MEDIA = "ms-media";
const YARN_BIN = "yarn";
const MYPY_CACHE_ROOT = "/tmp/symbiolink-mypy";

export function parseFastArgs(argv) {
  const options = { concurrency: DEFAULT_CONCURRENCY, services: new Set() };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--concurrency") {
      options.concurrency = Number(argv[(i += 1)]);
    } else if (argv[i] === "--service") {
      options.services.add(argv[(i += 1)] ?? "");
    } else {
      throw new Error(`Argumento invalido: ${argv[i]}`);
    }
  }
  if (!Number.isInteger(options.concurrency) || options.concurrency < 1) {
    throw new Error("--concurrency debe ser un entero >= 1");
  }
  return options;
}

export function resolveJdk27Home(env = process.env, existsFn = existsSync, listFn = readdirSync) {
  if (env.JDK27_HOME && existsFn(env.JDK27_HOME)) return env.JDK27_HOME;
  if (env.JAVA_HOME && /27/.test(env.JAVA_HOME) && existsFn(env.JAVA_HOME)) return env.JAVA_HOME;
  const jdksDir = join(homedir(), ".jdks");
  if (!existsFn(jdksDir)) return env.JAVA_HOME;
  const found = listFn(jdksDir).find((name) => name.includes("27") && !name.startsWith("."));
  return found ? join(jdksDir, found) : env.JAVA_HOME;
}

export function toWslPath(winPath) {
  const normalized = winPath.replaceAll("\\", "/");
  const match = /^([A-Za-z]):\/(.*)$/.exec(normalized);
  return match ? `/mnt/${match[1].toLowerCase()}/${match[2]}` : normalized;
}

function buildJavaEnv(baseEnv = process.env) {
  const jdkHome = resolveJdk27Home(baseEnv);
  if (!jdkHome) return { ...baseEnv };
  const sep = process.platform === "win32" ? ";" : ":";
  return { ...baseEnv, JAVA_HOME: jdkHome, PATH: `${join(jdkHome, "bin")}${sep}${baseEnv.PATH ?? ""}` };
}

function nestTask(name, dirName) {
  const cwd = join(APPS_DIR, dirName);
  const commands = [[YARN_BIN, ["lint"]], [YARN_BIN, ["typecheck"]], [YARN_BIN, ["test"]]];
  return { name, commands: commands.map(([cmd, args]) => ({ cmd, args, cwd })) };
}

function webClientTask() {
  const cwd = join(APPS_DIR, `symbiolink-${SERVICE_WEB}`);
  return {
    name: SERVICE_WEB,
    commands: [
      { cmd: YARN_BIN, args: ["typecheck"], cwd },
      { cmd: YARN_BIN, args: ["typecheck:e2e"], cwd },
      { cmd: YARN_BIN, args: ["test", "--watch=false"], cwd },
    ],
  };
}

function javaMavenTask(name, dirName, extraArgs) {
  const isWin = process.platform === "win32";
  const wrapper = join(APPS_DIR, dirName, isWin ? "mvnw.cmd" : "mvnw");
  const env = buildJavaEnv();
  return { name, commands: [{ cmd: wrapper, args: ["test", ...extraArgs], cwd: join(APPS_DIR, dirName), env }] };
}

function gradleTask() {
  const isWin = process.platform === "win32";
  const cwd = join(APPS_DIR, `symbiolink-${SERVICE_PAYMENT}`);
  const wrapper = join(cwd, isWin ? "gradlew.bat" : "gradlew");
  return { name: SERVICE_PAYMENT, commands: [{ cmd: wrapper, args: ["unitTest", "--console=plain"], cwd, env: buildJavaEnv() }] };
}

function resolveVenvBin(appDir, venvSlug) {
  const candidates = [join(appDir, ".venv"), join(homedir(), ".venvs", venvSlug)];
  const sub = process.platform === "win32" ? "Scripts" : "bin";
  const exe = process.platform === "win32" ? "pytest.exe" : "pytest";
  return candidates.map((root) => join(root, sub)).find((dir) => existsSync(join(dir, exe)));
}

export function resolvePythonExecutable(localBin, platform = process.platform, existsFn = existsSync) {
  const pathImpl = platform === "win32" ? win32 : posix;
  const candidates = platform === "win32" ? ["python.exe", "python"] : ["python3", "python"];
  for (const name of candidates) {
    const candidate = pathImpl.join(localBin, name);
    if (existsFn(candidate)) {
      return candidate;
    }
  }
  return pathImpl.join(localBin, candidates[0]);
}

function pythonTask(name, dirName, venvSlug) {
  const appDir = join(APPS_DIR, dirName);
  const localBin = resolveVenvBin(appDir, venvSlug);
  if (localBin) {
    const pythonExe = resolvePythonExecutable(localBin);
    const cache =
      process.platform === "win32" ? join(tmpdir(), `symbiolink-mypy-${name}`) : `${MYPY_CACHE_ROOT}-${name}`;
    return {
      name,
      commands: [
        { cmd: pythonExe, args: ["-m", "mypy", "--strict", "--cache-dir", cache, "."], cwd: appDir },
        { cmd: pythonExe, args: ["-m", "pytest", "-m", "not integration", "-n", "auto", "-q"], cwd: appDir },
      ],
    };
  }
  const wslCmd = buildWslPythonScript(appDir, name, venvSlug);
  return { name, commands: [{ cmd: "wsl", args: ["-e", "bash", "-lc", wslCmd], cwd: ROOT_DIR }] };
}

export function buildWslPythonScript(appDir, name, venvSlug) {
  const wslApp = toWslPath(appDir);
  const cache = `${MYPY_CACHE_ROOT}-${name}`;
  return [
    `cd '${wslApp}'`,
    `if [ -x .venv/bin/pytest ]; then B='.venv/bin'; elif [ -x "$HOME/.venvs/${venvSlug}/bin/pytest" ]; then B="$HOME/.venvs/${venvSlug}/bin"; else echo "Falta virtualenv ${venvSlug}" >&2; exit 1; fi`,
    `"$B/mypy" --strict --cache-dir '${cache}' .`,
    `"$B/pytest" -m 'not integration' -n auto -q`,
  ].join(" && ");
}

function buildAllTasks() {
  return [
    { name: "infra-scripts", commands: [{ cmd: process.execPath, args: ["--test", ...findScriptTests()], cwd: ROOT_DIR }] },
    nestTask(SERVICE_GATEWAY, `symbiolink-${SERVICE_GATEWAY}`),
    nestTask(SERVICE_TEMPLATE, `symbiolink-${SERVICE_TEMPLATE}`),
    nestTask(SERVICE_ANALYTICS, `symbiolink-${SERVICE_ANALYTICS}`),
    webClientTask(),
    javaMavenTask(SERVICE_IDENTITY, `symbiolink-${SERVICE_IDENTITY}`, ["-DexcludedTestGroups=integration"]),
    javaMavenTask(SERVICE_PROFILE, `symbiolink-${SERVICE_PROFILE}`, ["-Punit"]),
    gradleTask(),
    pythonTask(SERVICE_PLAN, `symbiolink-${SERVICE_PLAN}`, "symbiolink-plan"),
    pythonTask(SERVICE_MEDIA, `symbiolink-${SERVICE_MEDIA}`, "symbiolink-media"),
  ];
}

function findScriptTests() {
  return readdirSync(join(ROOT_DIR, "infra", "scripts"))
    .filter((file) => file.endsWith(".test.mjs"))
    .map((file) => join("infra", "scripts", file));
}

function execAsync({ cmd, args, cwd, env }) {
  return new Promise((resolve) => {
    const needsCmd = process.platform === "win32" && (cmd === YARN_BIN || /\.(?:cmd|bat)$/i.test(cmd));
    const bin = needsCmd ? "cmd.exe" : cmd;
    const finalArgs = needsCmd ? ["/d", "/c", cmd, ...args] : args;
    const child = spawn(bin, finalArgs, { cwd, env: env ?? process.env, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let logs = "";
    child.stdout.on("data", (chunk) => (logs += chunk));
    child.stderr.on("data", (chunk) => (logs += chunk));
    child.on("error", (error) => resolve({ ok: false, code: 1, logs: `${logs}No se pudo ejecutar ${cmd}: ${error.message}
` }));
    child.on("close", (code) => resolve({ ok: code === 0, code: code ?? 1, logs }));
  });
}

async function executeTask(task) {
  const started = Date.now();
  let combinedLogs = "";
  for (const step of task.commands) {
    const result = await execAsync(step);
    combinedLogs += result.logs;
    if (!result.ok) {
      return { name: task.name, status: STATUS_FAIL, seconds: (Date.now() - started) / MS_PER_SECOND, logs: combinedLogs };
    }
  }
  return { name: task.name, status: STATUS_PASS, seconds: (Date.now() - started) / MS_PER_SECOND, logs: combinedLogs };
}

export async function runInPool(tasks, concurrency, runner = executeTask) {
  const results = new Array(tasks.length);
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await runner(tasks[index]);
      console.log(`[${results[index].status}] ${results[index].name} (${results[index].seconds.toFixed(1)}s)`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  return results;
}

function selectTasks(tasks, servicesFilter) {
  if (servicesFilter.size === 0) return tasks;
  return tasks.filter((task) => servicesFilter.has(task.name));
}

async function main() {
  const startedAll = Date.now();
  const options = parseFastArgs(process.argv.slice(2));
  const guardrails = spawnSync(process.execPath, [join(ROOT_DIR, "infra", "scripts", "check-infra-guardrails.mjs")], {
    cwd: ROOT_DIR,
    stdio: "inherit",
  });
  if (guardrails.status !== 0) process.exit(1);
  const selected = selectTasks(buildAllTasks(), options.services);
  if (selected.length === 0) throw new Error("Ningun servicio coincide con --service.");
  const results = await runInPool(selected, options.concurrency);
  const failed = results.filter((r) => r.status === STATUS_FAIL);
  for (const item of failed) {
    console.error(`\n--- ERROR EN ${item.name} ---\n${item.logs}`);
  }
  const totalSec = ((Date.now() - startedAll) / MS_PER_SECOND).toFixed(1);
  console.log(`\nResumen rapido: ${results.length - failed.length}/${results.length} en verde en ${totalSec}s`);
  if (failed.length > 0) process.exitCode = 1;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error(String(error.message ?? error));
    process.exitCode = 1;
  });
}
