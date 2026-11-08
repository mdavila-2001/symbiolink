import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ThemeEngineService } from '../services/theme-engine.service';
import {
  DEFAULT_TEMPLATE_ID,
  isTemplateCategoryFilter,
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
});
