#!/usr/bin/env node
/**
 * Captura cada sección de la galería /dev/ui con Edge/Chrome headless, sin dependencias.
 *
 * Uso (desde apps/symbiolink-web-client):
 *   node tools/capture-atoms.mjs --section button
 *   node tools/capture-atoms.mjs --section chip --section badge --mobile
 *   node tools/capture-atoms.mjs            (todas las secciones)
 * Opciones: --port 4300, --mobile (añade una captura a 390 px).
 * Variable SYMBIOLINK_BROWSER para forzar la ruta del navegador.
 */
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const DEFAULT_PORT = 4300;
const SHOWCASE_PATH = '/dev/ui';
const OUT_DIR = resolve('__screenshots__');
const READY_TIMEOUT_MS = 180_000;
const POLL_INTERVAL_MS = 1_000;
const VIRTUAL_TIME_BUDGET_MS = 6_000;
const MIN_PNG_BYTES = 10_000;
const DESKTOP_SIZE = '1280,900';
const MOBILE_SIZE = '390,1400';
const SECTIONS = ['button', 'spinner', 'badge', 'chip', 'tab-list', 'text-input', 'number-input', 'textarea', 'select', 'checkbox', 'radio-group', 'switch', 'file-input', 'date-input', 'phone-input'];
const BROWSERS = [
  String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
  String.raw`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
  String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
  '/usr/bin/google-chrome',
  '/usr/bin/microsoft-edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

function parseArgs(argv) {
  const options = { sections: [], mobile: false, port: DEFAULT_PORT };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--section') options.sections.push(argv[++index]);
    else if (arg === '--port') options.port = Number(argv[++index]);
    else if (arg === '--mobile') options.mobile = true;
    else throw new Error(`Argumento desconocido: ${arg}`);
  }
  if (options.sections.length === 0) options.sections = SECTIONS;
  return options;
}

function findBrowser() {
  const forced = process.env.SYMBIOLINK_BROWSER;
  const found = forced ?? BROWSERS.find((candidate) => existsSync(candidate));
  if (!found) throw new Error('No se encontró Edge/Chrome; define SYMBIOLINK_BROWSER');
  return found;
}

function startDevServer(port) {
  const ngBin = join('node_modules', '@angular', 'cli', 'bin', 'ng.js');
  const args = [ngBin, 'serve', '--configuration', 'development', '--host', '127.0.0.1', '--port', String(port), '--no-open', '--no-live-reload'];
  const child = spawn(process.execPath, args, { stdio: 'pipe' });
  const log = [];
  child.stdout.on('data', (chunk) => log.push(String(chunk)));
  child.stderr.on('data', (chunk) => log.push(String(chunk)));
  return { child, log };
}

async function waitUntilReady(url, log) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return; // NOSONAR: el sondeo es secuencial a propósito
    } catch {
      // el servidor aún no escucha: se reintenta
    }
    await new Promise((done) => setTimeout(done, POLL_INTERVAL_MS));
  }
  throw new Error(`El servidor no respondió en ${READY_TIMEOUT_MS} ms.\n${log.join('').slice(-2000)}`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') {
    await execFileAsync('taskkill', ['/pid', String(child.pid), '/T', '/F']).catch(() => undefined);
  } else {
    child.kill('SIGTERM');
  }
}

async function capture(browser, url, size, file) {
  const profile = await mkdtemp(join(tmpdir(), 'symbiolink-capture-'));
  try {
    await execFileAsync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--no-default-browser-check', '--disable-extensions', '--force-device-scale-factor=1',
      `--user-data-dir=${profile}`, `--window-size=${size}`,
      `--virtual-time-budget=${VIRTUAL_TIME_BUDGET_MS}`, `--screenshot=${file}`, url,
    ]);
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
  const { size: bytes } = await stat(file);
  if (bytes < MIN_PNG_BYTES) throw new Error(`Captura sospechosamente pequeña (${bytes} bytes): ${file}`);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const browser = findBrowser();
  const base = `http://127.0.0.1:${options.port}`;
  await mkdir(OUT_DIR, { recursive: true });
  const { child, log } = startDevServer(options.port);
  const written = [];
  try {
    await waitUntilReady(`${base}${SHOWCASE_PATH}`, log);
    for (const section of options.sections) {
      const url = `${base}${SHOWCASE_PATH}?section=${section}`;
      const sizes = [[DESKTOP_SIZE, `${section}.png`]];
      if (options.mobile) sizes.push([MOBILE_SIZE, `${section}.mobile.png`]);
      for (const [size, name] of sizes) {
        const file = join(OUT_DIR, name);
        await capture(browser, url, size, file); // NOSONAR: una captura a la vez, un perfil de navegador cada una
        written.push(file);
      }
    }
  } finally {
    await stopServer(child);
  }
  console.log(written.join('\n'));
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
