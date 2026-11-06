import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';
import { ThemeEngineService } from './core/services/theme-engine.service';
import { WorkspaceFacadeService } from './core/services/workspace-facade.service';

describe('SymbioLink Sprint 01 UI Design System & Components (1.1a Laura + 1.1b Sebastián)', () => {
  it('should create the root App shell', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should validate all 4 foundational themes against MongoDB $jsonSchema hex rules (1.1a Laura)', () => {
    TestBed.configureTestingModule({});
    const themeEngine = TestBed.inject(ThemeEngineService);
    const catalog = themeEngine.catalog();

    expect(catalog.map((item) => item.id)).toEqual([
      'minimal',
      'dark',
      'creator',
      'professional',
    ]);
    for (const template of catalog) {
      expect(themeEngine.isValidJsonSchemaTokens(template.tokens)).toBe(true);
      const cssVars = themeEngine.toCssVariablesMap(template.tokens);
      expect(cssVars['--theme-bg']).toBe(template.tokens.global.backgroundColor);
      expect(cssVars['--theme-accent']).toBe(template.tokens.global.accentColor);
    }
  });

  it('should enforce QUOTA_LOCKED_403 when selecting a PRO theme on BASICO plan and apply after upgrade (1.1a & 1.1b)', () => {
    TestBed.configureTestingModule({});
    const themeEngine = TestBed.inject(ThemeEngineService);
    const facade = TestBed.inject(WorkspaceFacadeService);

    const creatorTheme = themeEngine.findById('creator');
    facade.selectTemplate(creatorTheme);
    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');

    facade.upgradeToProPlan();
    expect(facade.viewState()).toBe('LOADED');
    expect(facade.quota().planCode).toBe('PRO');

    facade.selectTemplate(creatorTheme);
    expect(facade.activeProfile().activeTemplateId).toBe('creator');
  });
});
