#!/usr/bin/env node
/**
 * Descarga una sola vez las banderas SVG (flag-icons, licencia MIT) de los países del dataset
 * a public/assets/flags/ junto con su LICENSE. Los archivos se commitean; no hay dependencia npm.
 *
 * Uso (desde apps/symbiolink-web-client): node tools/fetch-flags.mjs
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const BASE_URL = 'https://raw.githubusercontent.com/lipis/flag-icons/main';
const FLAG_PATH = '/flags/4x3';
const LICENSE_PATH = '/LICENSE';
const DATASET = resolve('src/app/shared/components/atoms/phone-input/country-dial-codes.model.ts');
const OUT_DIR = resolve('public/assets/flags');
const BATCH_SIZE = 12;

async function readIsoCodes() {
  const source = await readFile(DATASET, 'utf8');
  return [...source.matchAll(/\['([A-Z]{2})',\s*'\d+'\]/g)].map((match) => match[1]);
}

async function download(path, target) {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}: ${path}`);
  }
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
}

async function downloadFlag(iso2) {
  const name = iso2.toLowerCase();
  const target = join(OUT_DIR, `${name}.svg`);
  if (existsSync(target)) {
    return 'skipped';
  }
  await download(`${FLAG_PATH}/${name}.svg`, target);
  return 'downloaded';
}

async function main() {
  const isoCodes = await readIsoCodes();
  await mkdir(OUT_DIR, { recursive: true });
  const failures = [];
  let downloaded = 0;
  for (let start = 0; start < isoCodes.length; start += BATCH_SIZE) {
    const batch = isoCodes.slice(start, start + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(downloadFlag));
    results.forEach((result, index) => {
      if (result.status === 'rejected') failures.push(`${batch[index]}: ${result.reason.message}`);
      else if (result.value === 'downloaded') downloaded += 1;
    });
  }
  await download(LICENSE_PATH, join(OUT_DIR, 'LICENSE'));
  console.log(
    `${isoCodes.length} países, ${downloaded} descargadas, ${failures.length} con error.`,
  );
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
