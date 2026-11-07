import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = join(process.cwd(), 'src');
const GLOBAL_CSS = readFileSync(join(SRC_DIR, 'styles.css'), 'utf8');

const CLASS_ATTRIBUTE = /(?<![\w-])class="([^"]*)"/g;
const HOST_CLASS = /(?<![\w-])class:\s*'([^']*)'/g;
const CLASS_BINDING = /\[class\.(sl-[a-z0-9-]+)\]/g;
const DEFINED_CLASS = /\.(sl-[a-z0-9-]+)/g;
const SL_CLASS = /^sl-[a-z0-9-]+$/;

/** Utilidades globales que se quedan para siempre. */
const ALLOWED: readonly string[] = ['sl-motion-item', 'sl-tabular', 'sl-visually-hidden'];

/**
 * Clases de componente que todavía viven en styles.css. Cada commit de migración borra de aquí los
 * nombres cuyo último consumidor desaparece; cuando la lista queda vacía este spec fija las utilidades.
 */
const LEGACY_STILL_ALLOWED: readonly string[] = [
  'sl-studio-shell',
  'sl-studio-sidebar',
  'sl-studio-main',
  'sl-studio-header',
  'sl-studio-title',
  'sl-studio-subtitle',
  'sl-studio-grid',
  'sl-brand-row',
  'sl-brand-mark',
  'sl-brand-name',
  'sl-nav-list',
  'sl-nav-btn',
  'sl-kpi-strip',
  'sl-kpi-tile',
  'sl-kpi-label',
  'sl-kpi-value',
  'sl-kpi-caption',
  'sl-panel',
  'sl-panel-header',
  'sl-panel-title',
  'sl-panel-description',
  'sl-btn',
  'sl-btn-primary',
  'sl-btn-secondary',
  'sl-btn-danger',
  'sl-chip',
  'sl-chip-neutral',
  'sl-chip-success',
  'sl-chip-warning',
  'sl-chip-accent',
  'sl-chip-danger',
  'sl-field-group',
  'sl-field-label',
  'sl-field-hint',
  'sl-input',
  'sl-public-stage',
  'sl-public-column',
  'sl-public-hero',
  'sl-public-avatar',
  'sl-public-h1',
  'sl-public-bio',
  'sl-public-section',
  'sl-public-section-heading',
  'sl-public-links-list',
  'sl-public-link-row',
  'sl-public-link-title',
  'sl-public-link-meta',
  'sl-public-link-cta',
  'sl-public-footer',
  'sl-motion-delay-1',
  'sl-motion-delay-2',
  'sl-motion-delay-3',
];

function unique(names: readonly string[]): readonly string[] {
  return [...new Set(names)].sort();
}

/** Clases `sl-*` usadas en `class="…"`, `[class.sl-…]` y `host: { class: '…' }`; ignora tokens `--sl-*` y `data-ui`. */
function classesReferencedIn(source: string): readonly string[] {
  const fromAttributes = [...source.matchAll(CLASS_ATTRIBUTE), ...source.matchAll(HOST_CLASS)].flatMap(
    (match) => match[1].split(/\s+/),
  );
  const fromBindings = [...source.matchAll(CLASS_BINDING)].map((match) => match[1]);
  return unique([...fromAttributes, ...fromBindings].filter((name) => SL_CLASS.test(name)));
}

function classesDefinedIn(css: string): readonly string[] {
  return unique([...css.matchAll(DEFINED_CLASS)].map((match) => match[1]));
}

function templateSources(): readonly string[] {
  const files = readdirSync(join(SRC_DIR, 'app'), { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(ts|html)$/.test(file) && !file.endsWith('.spec.ts'),
  );
  return files.map((file) => readFileSync(join(SRC_DIR, 'app', file), 'utf8'));
}

const REFERENCED = unique(templateSources().flatMap((source) => classesReferencedIn(source)));
const DEFINED = classesDefinedIn(GLOBAL_CSS);
const PERMITTED = new Set([...ALLOWED, ...LEGACY_STILL_ALLOWED]);

describe('Legacy sl-* classes (styles.css vs templates)', () => {
  it('Given class, binding and host markup, When extracting, Then only sl classes are found and tokens are ignored', () => {
    const source = `<div class="sl-a plain" [class.sl-b]="on" data-ui="sl-c" style="gap: var(--sl-space-4)"></div>
      host: { class: 'sl-d other' }`;

    expect(classesReferencedIn(source)).toEqual(['sl-a', 'sl-b', 'sl-d']);
  });

  it('Given every sl class used in templates, When compared with styles.css, Then none is undefined', () => {
    const undefinedClasses = REFERENCED.filter((name) => !DEFINED.includes(name));

    expect(undefinedClasses).toEqual([]);
  });

  it('Given styles.css, When its sl classes are listed, Then each is a permanent utility or a tracked legacy class', () => {
    const untracked = DEFINED.filter((name) => !PERMITTED.has(name));

    expect(untracked).toEqual([]);
  });

  it('Given the templates, When their sl classes are listed, Then each is a permanent utility or a tracked legacy class', () => {
    const untracked = REFERENCED.filter((name) => !PERMITTED.has(name));

    expect(untracked).toEqual([]);
  });

  it('Given the legacy list, When checked, Then every entry is still defined or used (remove it once migrated)', () => {
    const stale = LEGACY_STILL_ALLOWED.filter((name) => !DEFINED.includes(name) && !REFERENCED.includes(name));

    expect(stale).toEqual([]);
  });
});
