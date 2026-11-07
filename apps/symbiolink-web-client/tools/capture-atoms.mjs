#!/usr/bin/env node
/**
 * Captura secciones de la galería /dev/ui y rutas reales con Edge/Chrome headless, sin dependencias.
 *
 * Uso (desde apps/symbiolink-web-client):
 *   node tools/capture-atoms.mjs --section button
 *   node tools/capture-atoms.mjs --section chip --section badge --mobile
 *   node tools/capture-atoms.mjs --route /dashboard --route /valeria.arch
 *   node tools/capture-atoms.mjs            (todas las secciones)
 * Opciones: --port 4300, --mobile (añade una captura a 390 px), --size 1440x900 (gana sobre los
 * tamaños por defecto), --out <carpeta> (por defecto __screenshots__).
 * Variable SYMBIOLINK_BROWSER para forzar la ruta del navegador.
 * En Git Bash define MSYS_NO_PATHCONV=1 al usar --route (si no, "/auth" se convierte en una ruta de Windows).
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
const DEFAULT_OUT_DIR = '__screenshots__';
const READY_TIMEOUT_MS = 180_000;
const POLL_INTERVAL_MS = 1_000;
const VIRTUAL_TIME_BUDGET_MS = 6_000;
const MIN_PNG_BYTES = 10_000;
const DESKTOP_SIZE = '1280,900';
const WIDE_SIZE = '1440,1200';
const ROUTE_SIZE = '1440,2200';
const MOBILE_SIZE = '390,1400';
// Mantener sincronizada con SHOWCASE_SECTIONS de ui-showcase-page.component.ts.
const SECTIONS = [
  'button',
  'link-button',
  'avatar',
  'spinner',
  'badge',
  'chip',
  'tab-list',
  'text-input',
  'number-input',
  'textarea',
  'select',
  'checkbox',
  'radio-group',
  'switch',
  'file-input',
  'date-input',
  'phone-input',
  'panel',
  'page-header',
  'brand',
  'form-actions',
  'password-field',
  'password-strength-meter',
  'view-state-inspector',
  'public-link-row',
  'template-card',
  'skeleton-loader',
  'empty-state-card',
  'problem-details-banner',
  'quota-upgrade-modal',
  'login-form',
  'register-form',
  'link-create-form',
  'link-item-card',
  'profile-switcher-dropdown',
  'dashboard-navbar',
  'template-selector',
  'live-device-preview',
  'composite-block-renderer',
  'public-profile-header',
  'suspended-profile-notice',
];
// Organismos y vistas anchas: con 1280 px se corta la rejilla del estudio.
const WIDE_SECTIONS = new Set([
  'panel',
  'public-link-row',
  'login-form',
  'register-form',
  'link-create-form',
  'link-item-card',
  'dashboard-navbar',
  'template-selector',
  'live-device-preview',
  'composite-block-renderer',
  'public-profile-header',
  'suspended-profile-notice',
]);
const BROWSERS = [
  String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
  String.raw`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
  String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
  '/usr/bin/google-chrome',
  '/usr/bin/microsoft-edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

const VALUE_FLAGS = new Map([
  ['--section', (options, value) => options.sections.push(value)],
  ['--route', (options, value) => options.routes.push(value)],
  [
    '--port',
    (options, value) => {
      options.port = Number(value);
    },
  ],
  [
    '--size',
    (options, value) => {
      options.size = value.replace('x', ',');
    },
  ],
  [
    '--out',
    (options, value) => {
      options.out = value;
    },
  ],
]);

function parseArgs(argv) {
  const options = {
    sections: [],
    routes: [],
    mobile: false,
    port: DEFAULT_PORT,
    size: undefined,
    out: DEFAULT_OUT_DIR,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--mobile') options.mobile = true;
    else if (VALUE_FLAGS.has(arg)) VALUE_FLAGS.get(arg)(options, argv[++index]);
    else throw new Error(`Argumento desconocido: ${arg}`);
  }
  if (options.sections.length === 0 && options.routes.length === 0) options.sections = SECTIONS;
  return options;
}

function slugOf(route) {
  return route.replace(/^\/+/, '').replaceAll('/', '-') || 'home';
}

function sectionSize(section, override) {
  if (override) return override;
  return WIDE_SECTIONS.has(section) ? WIDE_SIZE : DESKTOP_SIZE;
}

/** Cada destino: ruta a abrir, nombre base del PNG y tamaño de ventana de escritorio. */
function buildTargets(options) {
  const sections = options.sections.map((section) => ({
    path: `${SHOWCASE_PATH}?section=${section}`,
    name: section,
    size: sectionSize(section, options.size),
  }));
  const routes = options.routes.map((route) => ({
    path: route,
    name: `route-${slugOf(route)}`,
    size: options.size ?? ROUTE_SIZE,
  }));
  return [...sections, ...routes];
}

function findBrowser() {
  const forced = process.env.SYMBIOLINK_BROWSER;
  const found = forced ?? BROWSERS.find((candidate) => existsSync(candidate));
  if (!found) throw new Error('No se encontró Edge/Chrome; define SYMBIOLINK_BROWSER');
  return found;
}

function startDevServer(port) {
  const ngBin = join('node_modules', '@angular', 'cli', 'bin', 'ng.js');
  const args = [
    ngBin,
    'serve',
    '--configuration',
    'development',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--no-open',
    '--no-live-reload',
  ];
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
  throw new Error(
    `El servidor no respondió en ${READY_TIMEOUT_MS} ms.\n${log.join('').slice(-2000)}`,
  );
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
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--force-device-scale-factor=1',
      `--user-data-dir=${profile}`,
      `--window-size=${size}`,
      `--virtual-time-budget=${VIRTUAL_TIME_BUDGET_MS}`,
      `--screenshot=${file}`,
      url,
    ]);
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
  const { size: bytes } = await stat(file);
  if (bytes < MIN_PNG_BYTES)
    throw new Error(`Captura sospechosamente pequeña (${bytes} bytes): ${file}`);
}

async function captureTarget(context, target) {
  const { browser, base, outDir, mobile } = context;
  const url = `${base}${target.path}`;
  const shots = [[target.size, `${target.name}.png`]];
  if (mobile) shots.push([MOBILE_SIZE, `${target.name}.mobile.png`]);
  const written = [];
  for (const [size, name] of shots) {
    const file = join(outDir, name);
    await capture(browser, url, size, file); // NOSONAR: una captura a la vez, un perfil de navegador cada una
    written.push(file);
  }
  return written;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(options.out);
  const context = {
    browser: findBrowser(),
    base: `http://127.0.0.1:${options.port}`,
    outDir,
    mobile: options.mobile,
  };
  await mkdir(outDir, { recursive: true });
  const { child, log } = startDevServer(options.port);
  const written = [];
  try {
    await waitUntilReady(`${context.base}${SHOWCASE_PATH}`, log);
    for (const target of buildTargets(options)) {
      written.push(...(await captureTarget(context, target))); // NOSONAR: capturas secuenciales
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
