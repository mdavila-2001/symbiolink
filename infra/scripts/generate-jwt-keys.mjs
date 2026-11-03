#!/usr/bin/env node
// Generates the RS256 key pair used to sign (ms-identity) and verify (api-gateway) JWTs.
// Usage: node infra/scripts/generate-jwt-keys.mjs
// Output: keys/private.key and keys/public.key at the repo root (both git-ignored).
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RSA_MODULUS_BITS = 2048;
const PRIVATE_FILE_MODE = 0o600;
const PUBLIC_FILE_MODE = 0o644;
const KEYS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'keys');
const PRIVATE_PATH = join(KEYS_DIR, 'private.key');
const PUBLIC_PATH = join(KEYS_DIR, 'public.key');

function buildKeyPair() {
  return generateKeyPairSync('rsa', {
    modulusLength: RSA_MODULUS_BITS,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function assertNoExistingKeys() {
  if (existsSync(PRIVATE_PATH) || existsSync(PUBLIC_PATH)) {
    throw new Error(`Keys already exist in ${KEYS_DIR}. Delete them manually to rotate.`);
  }
}

function persist({ privateKey, publicKey }) {
  mkdirSync(KEYS_DIR, { recursive: true });
  writeFileSync(PRIVATE_PATH, privateKey, { mode: PRIVATE_FILE_MODE });
  writeFileSync(PUBLIC_PATH, publicKey, { mode: PUBLIC_FILE_MODE });
}

assertNoExistingKeys();
persist(buildKeyPair());
console.log(`Generated ${PRIVATE_PATH} (ms-identity only) and ${PUBLIC_PATH} (shareable).`);
