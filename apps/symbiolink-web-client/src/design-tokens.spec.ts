import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(process.cwd(), 'src');
const GLOBAL_CSS = readFileSync(join(SRC_DIR, 'styles.css'), 'utf8');
const TOKEN_REFERENCE = /var\((--sl-[a-z0-9-]+)\)/g;
const TOKEN_DEFINITION = /^\s*(--sl-[a-z0-9-]+):\s*([^;]+);/gm;
const MIN_TEXT_CONTRAST = 4.5;
const MIN_NON_TEXT_CONTRAST = 3;

function definedTokens(): ReadonlyMap<string, string> {
  const entries = [...GLOBAL_CSS.matchAll(TOKEN_DEFINITION)].map(
    (match) => [match[1], match[2].trim()] as const,
  );
  return new Map(entries);
}

function referencedTokens(): ReadonlySet<string> {
  const files = readdirSync(SRC_DIR, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(ts|css)$/.test(file) && !file.endsWith('.spec.ts'),
  );
  const names = files.flatMap((file) =>
    [...readFileSync(join(SRC_DIR, file), 'utf8').matchAll(TOKEN_REFERENCE)].map((m) => m[1]),
  );
  return new Set(names);
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Design tokens (:root de src/styles.css)', () => {
  it('Given every var(--sl-*) in the sources, When compared with tokens.css, Then none is undefined', () => {
    const defined = definedTokens();

    const missing = [...referencedTokens()].filter((name) => !defined.has(name));

    expect(missing).toEqual([]);
  });

  it.each([
    ['ink', '--sl-color-surface'],
    ['ink-secondary', '--sl-color-surface'],
    ['ink-tertiary', '--sl-color-surface'],
    ['ink', '--sl-color-canvas'],
    ['ink-secondary', '--sl-color-canvas'],
    ['ink-tertiary', '--sl-color-canvas'],
    ['ink', '--sl-color-sidebar'],
    ['ink-secondary', '--sl-color-sidebar'],
    ['primary', '--sl-color-sidebar-active'],
    ['ink-tertiary', '--sl-color-surface-muted'],
    ['success', '--sl-color-success-surface'],
    ['warning', '--sl-color-warning-surface'],
    ['danger', '--sl-color-danger-surface'],
    ['primary', '--sl-color-primary-subtle'],
    ['danger', '--sl-color-surface'],
    ['primary', '--sl-color-surface'],
    ['accent', '--sl-color-surface'],
    ['accent', '--sl-color-accent-surface'],
    ['accent-ink', '--sl-color-accent'],
    ['showcase-ink', '--sl-color-showcase-bg'],
    ['showcase-ink', '--sl-color-showcase-surface'],
    ['showcase-muted', '--sl-color-showcase-bg'],
    ['ink-inverse', '--sl-color-primary'],
    ['ink-inverse', '--sl-color-danger'],
    ['ink-inverse', '--sl-color-success'],
    ['ink-inverse', '--sl-color-warning'],
    ['ink-inverse', '--sl-color-ink-secondary'],
    ['ink-secondary', '--sl-color-surface-disabled'],
  ])('Given text token %s, When placed on %s, Then it meets WCAG AA 4.5:1', (ink, surface) => {
    const defined = definedTokens();

    const ratio = contrastRatio(defined.get(`--sl-color-${ink}`) ?? '', defined.get(surface) ?? '');

    expect(ratio).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });

  it.each([
    ['border-strong', '--sl-color-surface'],
    ['border-hover', '--sl-color-surface'],
    ['border-focus', '--sl-color-surface'],
    ['primary', '--sl-color-surface'],
    ['accent', '--sl-color-surface'],
    ['ink-secondary', '--sl-color-surface'],
    ['danger', '--sl-color-surface'],
    ['success', '--sl-color-surface'],
    ['warning', '--sl-color-surface'],
  ])('Given control edge %s, When placed on %s, Then it meets WCAG 1.4.11 3:1', (edge, surface) => {
    const defined = definedTokens();

    const ratio = contrastRatio(
      defined.get(`--sl-color-${edge}`) ?? '',
      defined.get(surface) ?? '',
    );

    expect(ratio).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
  });
});
