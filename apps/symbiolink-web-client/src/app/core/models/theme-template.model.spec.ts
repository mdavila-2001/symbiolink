import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ThemeEngineService } from '../services/theme-engine.service';
import {
  DEFAULT_TEMPLATE_ID,
  formatThemeFontLabel,
  isTemplateCategoryFilter,
  matchesThemeFilters,
  resolveThemeTone,
  TEMPLATE_CATEGORY_TABS,
  templateAvailabilityFor,
  toThemeCssVariables,
} from './theme-template.model';

function catalog() {
  TestBed.configureTestingModule({});
  return TestBed.inject(ThemeEngineService);
}

describe('theme-template.model', () => {
  it('Given the category tabs, When listed, Then ALL comes first and every id is a valid filter', () => {
    expect(TEMPLATE_CATEGORY_TABS[0].id).toBe('ALL');
    expect(TEMPLATE_CATEGORY_TABS.every((tab) => isTemplateCategoryFilter(tab.id))).toBe(true);
  });

  it.each([
    ['ALL', true],
    ['DARK', true],
    ['dark', false],
    ['', false],
  ])('Given %s, When guarded, Then it is %s', (value, expected) => {
    expect(isTemplateCategoryFilter(value)).toBe(expected);
  });

  it('Given the default template id, When read, Then it is minimal', () => {
    expect(DEFAULT_TEMPLATE_ID).toBe('minimal');
  });

  it('Given tokens, When projected, Then the pure function matches the engine map', () => {
    const engine = catalog();
    const tokens = engine.findById('dark').tokens;

    expect(toThemeCssVariables(tokens)).toEqual(engine.toCssVariablesMap(tokens));
  });

  it('Given the premium creator theme, When on BASICO, Then it is locked; on PRO it is available', () => {
    const creator = catalog().findById('creator');

    expect(templateAvailabilityFor(creator, 'minimal', 'BASICO')).toBe('locked');
    expect(templateAvailabilityFor(creator, 'minimal', 'PRO')).toBe('available');
  });

  it('Given the active theme, When evaluated, Then it is active even if premium', () => {
    const creator = catalog().findById('creator');

    expect(templateAvailabilityFor(creator, 'creator', 'BASICO')).toBe('active');
  });

  it('Given button variants, gradient media and safe customCssVariables, When projected, Then CSS vars reflect them safely', () => {
    const engine = catalog();
    const neonVars = toThemeCssVariables(engine.findById('obsidian-neon').tokens);
    expect(neonVars['--theme-btn-bg']).toBe('transparent');
    expect(neonVars['--theme-btn-hover-scale']).toBe('1.03');
    expect(neonVars['--theme-bg-image']).toContain('radial-gradient(');

    const glassVars = toThemeCssVariables(engine.findById('glass-aurora').tokens);
    expect(glassVars['--theme-btn-border']).toBe('transparent');
    expect(glassVars['--theme-btn-border-width']).toBe('0px');

    const creatorVars = toThemeCssVariables(engine.findById('creator').tokens);
    expect(creatorVars['--theme-btn-bg']).toContain('color-mix(');
    expect(creatorVars['--theme-btn-ink']).toBe('#BE123C');

    const base = engine.findById('minimal').tokens;
    const customVars = toThemeCssVariables({
      ...base,
      customCssVariables: {
        '--theme-card-gap': '16px',
        'unsafe-key': '999px',
        '--theme-bad': 'red; background: url(javascript:alert(1))',
      },
    });
    expect(customVars['--theme-card-gap']).toBe('16px');
    expect(customVars['unsafe-key']).toBeUndefined();
    expect(customVars['--theme-bad']).toBeUndefined();

    const outlineOnLightVars = toThemeCssVariables({
      ...base,
      button: { ...base.button, variant: 'OUTLINE', backgroundColor: '#111827', textColor: '#FFFFFF' },
    });
    expect(outlineOnLightVars['--theme-btn-bg']).toBe('transparent');
    expect(outlineOnLightVars['--theme-btn-ink']).toBe('#111827');
  });

  it('Given foundational themes, When tone and font helpers run, Then tones and primary font names resolve cleanly', () => {
    const engine = catalog();
    expect(resolveThemeTone(engine.findById('minimal'))).toBe('LIGHT');
    expect(resolveThemeTone(engine.findById('dark'))).toBe('DARK');
    expect(resolveThemeTone(engine.findById('obsidian-neon'))).toBe('DARK');
    expect(formatThemeFontLabel('Plus Jakarta Sans, Inter, sans-serif')).toBe('Plus Jakarta Sans');
  });

  it('Given combined filters and query, When matchesThemeFilters runs, Then only matching templates pass', () => {
    const all = catalog().catalog();
    const darkProOnly = all.filter((theme) =>
      matchesThemeFilters(theme, { category: 'ALL', tone: 'DARK', plan: 'PRO', query: 'obsidian' }),
    );
    expect(darkProOnly.map((t) => t.id)).toEqual(['obsidian-neon']);

    const freeLight = all.filter((theme) =>
      matchesThemeFilters(theme, { category: 'ALL', tone: 'LIGHT', plan: 'FREE', query: '' }),
    );
    expect(freeLight.map((t) => t.id)).toEqual(['minimal']);
  });
});
