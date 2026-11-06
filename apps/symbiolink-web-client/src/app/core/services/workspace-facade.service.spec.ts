import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ThemeEngineService } from './theme-engine.service';
import { WorkspaceFacadeService } from './workspace-facade.service';

describe('WorkspaceFacadeService active theme variables', () => {
  it('Given the active theme, When read, Then the variables are its projected tokens', () => {
    const facade = TestBed.inject(WorkspaceFacadeService);
    const engine = TestBed.inject(ThemeEngineService);

    expect(facade.activeThemeCssVariables()).toEqual(engine.toCssVariablesMap(facade.activeTheme().tokens));
  });

  it('Given a pro plan, When another theme becomes active, Then the variables follow it', () => {
    const facade = TestBed.inject(WorkspaceFacadeService);
    const engine = TestBed.inject(ThemeEngineService);
    const before = facade.activeThemeCssVariables()['--theme-bg'];
    facade.upgradeToProPlan();

    facade.selectTemplate(engine.findById('dark'));

    expect(facade.activeThemeCssVariables()['--theme-bg']).toBe(engine.findById('dark').tokens.global.backgroundColor);
    expect(facade.activeThemeCssVariables()['--theme-bg']).not.toBe(before);
  });
});
