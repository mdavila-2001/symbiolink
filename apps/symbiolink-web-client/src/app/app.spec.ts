import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';
import { ThemeEngineService } from './core/services/theme-engine.service';
import { WorkspaceFacadeService } from './core/services/workspace-facade.service';
import { DashboardHomeContainerComponent } from './features/dashboard/containers/dashboard-home-container/dashboard-home-container.component';
import { PublicProfilePageContainerComponent } from './features/public-profile/containers/public-profile-page-container/public-profile-page-container.component';

describe('SymbioLink Sprint 01 UI Design System & Components (1.1a Laura + 1.1b Sebastián)', () => {
  it('should create the root App shell', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should validate all 8 foundational themes against MongoDB $jsonSchema hex rules (1.1a Laura)', () => {
    TestBed.configureTestingModule({});
    const themeEngine = TestBed.inject(ThemeEngineService);
    const catalog = themeEngine.catalog();

    expect(catalog.map((item) => item.id)).toEqual([
      'minimal',
      'dark',
      'creator',
      'professional',
      'obsidian-neon',
      'sunset-editorial',
      'glass-aurora',
      'studio-mono',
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

    facade.quota.update((current) => ({ ...current, planCode: 'PRO', maxProfiles: 10, maxActiveLinks: Number.POSITIVE_INFINITY }));
    facade.viewState.set('LOADED');
    expect(facade.viewState()).toBe('LOADED');
    expect(facade.quota().planCode).toBe('PRO');

    facade.selectTemplate(creatorTheme);
    expect(facade.activeProfile().activeTemplateId).toBe('creator');
  });

  it('should render all 5 ViewState branches in DashboardHomeContainerComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardHomeContainerComponent],
      providers: [provideRouter(routes)],
    }).compileComponents();

    const fixture = TestBed.createComponent(DashboardHomeContainerComponent);
    const facade = TestBed.inject(WorkspaceFacadeService);

    facade.viewState.set('LOADING');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-skeleton-loader')).toBeTruthy();

    facade.viewState.set('EMPTY');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-empty-state-card')).toBeTruthy();

    facade.viewState.set('QUOTA_LOCKED_403');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-quota-upgrade-modal')).toBeTruthy();

    facade.viewState.set('ERROR');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-problem-details-banner')).toBeTruthy();

    facade.viewState.set('LOADED');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-live-device-preview')).toBeTruthy();
  });

  it('should render public SSR profile and inject Schema.org JSON-LD (1.1b Sebastián)', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicProfilePageContainerComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
    const controller = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    controller.expectOne('/api/v1/public/profiles/valeria.arch').flush({
      id: 'prf-valeria-01',
      username: 'valeria.arch',
      displayName: 'Valeria Montes',
      bio: 'Arquitectura distribuida',
      avatarUrl: null,
      themeId: 'minimal',
      hideBranding: false,
      links: [],
    });
    const beaconReq = controller.expectOne('/api/v1/analytics/visits');
    beaconReq.flush(null, { status: 202, statusText: 'Accepted' });
    fixture.detectChanges();
    controller.verify();

    const h1 = fixture.nativeElement.querySelector('h1') as HTMLElement | null;
    expect(h1?.textContent).toContain('Valeria Montes');

    const jsonLd = document.getElementById('symbiolink-jsonld');
    expect(jsonLd).toBeTruthy();
    expect(jsonLd?.textContent).toContain('ProfilePage');
  });

  it('should send the root path to /auth, not to a demo profile that no longer exists in the backend', () => {
    const root = routes.find((route) => route.path === '');

    expect(root?.redirectTo).toBe('auth');
    expect(root?.pathMatch).toBe('full');
  });
});
