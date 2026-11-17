import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = resolve(import.meta.dirname, '..');

function collectTsFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (full.endsWith('.ts') && !full.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

function extractImports(filePath: string): string[] {
  const source = ts.createSourceFile(
    filePath,
    readFileSync(filePath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const modules: string[] = [];
  for (const stmt of source.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      modules.push(stmt.moduleSpecifier.text);
    }
  }
  return modules;
}

function findViolations(layerDir: string, forbiddenPrefixes: readonly string[]): string[] {
  const files = collectTsFiles(join(SRC_ROOT, layerDir));
  const violations: string[] = [];
  for (const file of files) {
    for (const mod of extractImports(file)) {
      if (forbiddenPrefixes.some((prefix) => mod === prefix || mod.startsWith(prefix))) {
        violations.push(`${file} imports forbidden '${mod}'`);
      }
    }
  }
  return violations;
}

describe('ms-analytics layer architecture boundaries', () => {
  it('domain layer has zero imports from pg, amqplib, NestJS, application, infrastructure or presentation', () => {
    const violations = findViolations('domain', [
      'pg',
      'amqplib',
      '@nestjs/',
      '../../application',
      '../../infrastructure',
      '../../presentation',
    ]);
    expect(violations).toEqual([]);
  });

  it('application layer has zero imports from pg, amqplib, NestJS, infrastructure or presentation', () => {
    const violations = findViolations('application', [
      'pg',
      'amqplib',
      '@nestjs/',
      '../../infrastructure',
      '../../presentation',
    ]);
    expect(violations).toEqual([]);
  });
});
