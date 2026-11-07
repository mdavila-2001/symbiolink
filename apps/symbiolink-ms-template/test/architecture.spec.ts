import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_ROOT = join(process.cwd(), 'src');
const DOMAIN_DIR = join(SRC_ROOT, 'domain');
const APPLICATION_DIR = join(SRC_ROOT, 'application');

const FORBIDDEN_IN_DOMAIN = [
  '@nestjs/',
  'mongoose',
  'mongodb',
  'amqplib',
  '/application/',
  '/infrastructure/',
  '/presentation/',
];

const FORBIDDEN_IN_APPLICATION = [
  'mongoose',
  'mongodb',
  'amqplib',
  '/infrastructure/',
  '/presentation/',
];

function collectSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractImports(content: string): string[] {
  const matches = content.matchAll(/(?:import|export)\s+[^'"]*from\s+['"]([^'"]+)['"]/g);
  return Array.from(matches, (match) => match[1]);
}

function findViolations(dir: string, forbiddenTokens: readonly string[]): string[] {
  const violations: string[] = [];
  for (const file of collectSourceFiles(dir)) {
    const imports = extractImports(readFileSync(file, 'utf8'));
    for (const specifier of imports) {
      if (forbiddenTokens.some((token) => specifier.includes(token))) {
        violations.push(`${relative(SRC_ROOT, file)} -> ${specifier}`);
      }
    }
  }
  return violations;
}

describe('Hexagonal & Clean Architecture boundaries', () => {
  it('keeps domain/ free of NestJS, Mongoose, AMQP and outer layer imports', () => {
    expect(findViolations(DOMAIN_DIR, FORBIDDEN_IN_DOMAIN)).toEqual([]);
  });

  it('keeps application/ free of Mongoose, AMQP, infrastructure/ and presentation/ imports', () => {
    expect(findViolations(APPLICATION_DIR, FORBIDDEN_IN_APPLICATION)).toEqual([]);
  });
});
