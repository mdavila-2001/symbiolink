import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHOWCASE_SECTIONS } from './pages/ui-showcase-page/ui-showcase-page.component';

const SECTIONS_LITERAL = /const SECTIONS = \[([^\]]*)\];/;
const QUOTED_NAME = /'([^']+)'/g;

function captureScriptSections(): readonly string[] {
  const script = readFileSync(join(process.cwd(), 'tools', 'capture-atoms.mjs'), 'utf8');
  const literal = SECTIONS_LITERAL.exec(script)?.[1] ?? '';
  return [...literal.matchAll(QUOTED_NAME)].map((match) => match[1]);
}

describe('tools/capture-atoms.mjs', () => {
  it('Given the showcase sections, When compared with the capture script, Then both lists match in order', () => {
    expect(captureScriptSections()).toEqual(SHOWCASE_SECTIONS);
  });
});
