import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  devOnlyRoutes,
  devOnlyServerRoutes,
} from './environment.development';

const ENV_DIR = join(process.cwd(), 'src', 'environments');

function read(file: string): string {
  return readFileSync(join(ENV_DIR, file), 'utf8');
}

describe('environment (production)', () => {
  it('Given environment.ts, When read, Then it declares no dev-only routes and never mentions the showcase', () => {
    const source = read('environment.ts');

    expect(source).toContain('devOnlyRoutes: Routes = []');
    expect(source).toContain('devOnlyServerRoutes: ServerRoute[] = []');
    expect(source).not.toContain('ui-showcase');
  });
});

describe('environment.development', () => {
  it('Given the development file, When routes are read, Then exactly one lazy dev/ui route exists', () => {
    expect(devOnlyRoutes).toHaveLength(1);
    expect(devOnlyRoutes[0].path).toBe('dev/ui');
    expect(devOnlyRoutes[0].loadComponent).toBeTypeOf('function');
  });

  it('Given the development file, When server routes are read, Then dev/ui renders on the client', () => {
    expect(devOnlyServerRoutes).toHaveLength(1);
    expect(devOnlyServerRoutes[0].path).toBe('dev/ui');
    expect(devOnlyServerRoutes[0].renderMode).toBeDefined();
  });
});
