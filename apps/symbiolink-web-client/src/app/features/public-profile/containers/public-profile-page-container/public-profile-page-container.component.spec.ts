import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { makeStateKey, PLATFORM_ID, RESPONSE_INIT, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../../app.routes';
import { type PublicProfileApiResponse } from '../../../../core/models/profile-api.model';
import { AnalyticsBeaconService } from '../../../../core/services/analytics-beacon.service';
import { statusOf } from '../../../../core/testing/http-fixtures';
import { PublicProfilePageContainerComponent } from './public-profile-page-container.component';

const VALERIA_DTO: PublicProfileApiResponse = {
  id: 'prf-valeria-01',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  bio: 'Sistemas distribuidos y arquitectura hexagonal.',
  avatarUrl: '/assets/valeria-portrait.svg',
  themeId: 'minimal',
  hideBranding: false,
  links: [
    {
      id: 'lnk-hexagonal-book',
      title: 'Arquitectura Hexagonal en Java 27',
      subtitle: 'Guía práctica',
      targetUrl: 'https://symbiolink.io/go/9b1deb4d',
      position: 1,
      isActive: true,
      clicksCount: 1842,
    },
    {
      id: 'lnk-outbox-workshop',
      title: 'Workshop RabbitMQ Outbox',
      subtitle: 'Entrega garantizada',
      targetUrl: 'https://symbiolink.io/go/4c21a8f0',
      position: 2,
      isActive: true,
      clicksCount: 1290,
    },
  ],
};

interface RenderOptions {
  readonly username: string;
  readonly sendBeaconMock?: ReturnType<typeof vi.fn>;
  readonly prefillTransferState?: PublicProfileApiResponse;
  readonly responseInit?: { status?: number };
}

function setup({ username, sendBeaconMock, prefillTransferState, responseInit }: RenderOptions) {
  const providers = [
    provideRouter(routes),
    provideHttpClient(),
    provideHttpClientTesting(),
    {
      provide: ActivatedRoute,
      useValue: { snapshot: { paramMap: convertToParamMap({ username }) } },
    },
    ...(sendBeaconMock
      ? [{ provide: AnalyticsBeaconService, useValue: { sendVisitBeacon: sendBeaconMock } }]
      : []),
    ...(responseInit ? [{ provide: RESPONSE_INIT, useValue: responseInit }] : []),
  ];

  TestBed.configureTestingModule({
    imports: [PublicProfilePageContainerComponent],
    providers,
  });

  if (prefillTransferState) {
    const key = makeStateKey<unknown>(`symbiolink.public-profile.${username.toLowerCase()}`);
    TestBed.inject(TransferState).set(key, { kind: 'FOUND', data: prefillTransferState });
  }

  const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
  const controller = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, controller };
}

function flushPublicProfile(
  controller: HttpTestingController,
  username: string,
  dto: PublicProfileApiResponse,
  expectHttpBeacon = true,
) {
  controller.expectOne(`/api/v1/public/profiles/${encodeURIComponent(username)}`).flush(dto);
  if (expectHttpBeacon) {
    for (const req of controller.match('/api/v1/analytics/visits')) {
      req.flush(null, statusOf(202));
    }
  }
}

describe('PublicProfilePageContainerComponent', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('Given an active username, When rendered, Then the single h1 is the display name', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given an active username, When rendered, Then the JSON-LD script describes a ProfilePage', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const jsonLd = document.getElementById('symbiolink-jsonld');
    expect(jsonLd?.textContent).toContain('ProfilePage');
  });

  it('Given an active username, When initialised, Then the page is indexable', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('index, follow');
    expect(TestBed.inject(Title).getTitle()).toContain('Valeria Montes');
  });

  it('Given a missing profile (404), When rendered, Then the notice shows, robots is noindex and status is 404', () => {
    const responseInit: { status?: number } = {};
    const { fixture, controller } = setup({ username: 'ghost-user', responseInit });
    controller.expectOne('/api/v1/public/profiles/ghost-user').flush(
      { code: 'ERR_PROFILE_NOT_FOUND_404', status: 404, title: 'Not Found', detail: 'Missing' },
      statusOf(404),
    );
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-suspended-profile-notice')).toBeTruthy();
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(responseInit.status).toBe(404);
  });

  it('Given a profile with hideBranding=false, When rendered, Then the claim link points to /auth and footer names the profile', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const claim = Array.from(root.querySelectorAll('a')).find((anchor) =>
      anchor.textContent?.includes('Reclamar mi perfil'),
    );
    expect(claim?.getAttribute('href')).toBe('/auth');
    expect(root.querySelector('.stage__footer')?.textContent).toContain('Valeria Montes');
  });

  it('Given a PRO profile with hideBranding=true, When rendered, Then SymbioLink branding and claim CTA are omitted', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', { ...VALERIA_DTO, hideBranding: true, themeId: 'creator' });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.stage__claim')).toBeNull();
    expect(root.querySelector('.stage__footer')?.textContent).not.toContain('Presencia verificada');
  });

  it('Given an active profile, When rendered, Then the stage carries the theme id and --theme-bg', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage');
    expect(stage?.getAttribute('data-theme-id')).toBe('minimal');
    expect(stage instanceof HTMLElement && stage.style.getPropertyValue('--theme-bg')).not.toBe('');
  });

  it('Given partial custom tokens (only global.backgroundColor), When rendered, Then they merge over the base theme instead of failing', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', {
      ...VALERIA_DTO,
      customTokens: { global: { backgroundColor: '#112233' } } as unknown as PublicProfileApiResponse['customTokens'],
    });
    fixture.detectChanges();

    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage') as HTMLElement;
    expect(stage.style.getPropertyValue('--theme-bg')).toBe('#112233');
    expect(stage.style.getPropertyValue('--theme-card-bg')).not.toBe('');
  });

  it('Given custom tokens with an invalid color, When rendered, Then the base theme is used', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', {
      ...VALERIA_DTO,
      customTokens: { global: { backgroundColor: 'url(javascript:1)' } } as unknown as PublicProfileApiResponse['customTokens'],
    });
    fixture.detectChanges();

    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage') as HTMLElement;
    expect(stage.style.getPropertyValue('--theme-bg')).not.toContain('javascript');
    expect(stage.style.getPropertyValue('--theme-bg')).not.toBe('');
  });

  it('Given an active profile, When rendered, Then there are no owner controls (theme switcher or studio link)', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const hrefs = Array.from(root.querySelectorAll('a')).map((anchor) => anchor.getAttribute('href'));
    expect(hrefs).not.toContain('/dashboard');
    expect(root.querySelector('[aria-label*="temas"]')).toBeNull();
  });

  it('Given the visible nodes, When rendered, Then one block renderer exists per active node', () => {
    const { fixture, controller } = setup({ username: 'valeria.arch' });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    const blocks = (fixture.nativeElement as HTMLElement).querySelectorAll('app-composite-block-renderer');
    expect(blocks).toHaveLength(2);
    expect(blocks[1].getAttribute('style')).toContain('--sl-stagger-index: 1');
  });

  it('Given an active profile, When initialised, Then it dispatches a visit beacon with real profileId and sets OpenGraph tags', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    const { fixture, controller } = setup({ username: 'valeria.arch', sendBeaconMock });
    flushPublicProfile(controller, 'valeria.arch', VALERIA_DTO);
    fixture.detectChanges();

    expect(sendBeaconMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'prf-valeria-01',
        username: 'valeria.arch',
      }),
    );
    expect(TestBed.inject(Meta).getTag('property="og:type"')?.content).toBe('profile');
    expect(TestBed.inject(Meta).getTag('name="twitter:card"')?.content).toBe('summary_large_image');
  });

  it('Given a 404 profile, When initialised, Then it does not dispatch a visit beacon', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    const { fixture, controller } = setup({ username: 'spam-account', sendBeaconMock });
    controller.expectOne('/api/v1/public/profiles/spam-account').flush({}, statusOf(404));
    fixture.detectChanges();

    expect(sendBeaconMock).not.toHaveBeenCalled();
  });

  it('Given SSR TransferState already holds the profile, When hydrated in browser, Then no duplicate HTTP fetch is made', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    const { fixture, controller } = setup({
      username: 'valeria.arch',
      sendBeaconMock,
      prefillTransferState: VALERIA_DTO,
    });

    controller.expectNone('/api/v1/public/profiles/valeria.arch');
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Valeria Montes');
    expect(sendBeaconMock).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: 'prf-valeria-01', username: 'valeria.arch' }),
    );
  });

  it('Given a profile with socialLinks and custom catalog theme, When rendered, Then social links open with noopener noreferrer and custom tokens apply', async () => {
    const { fixture, controller } = setup({ username: 'custom-creator' });
    controller.expectOne('/api/v1/public/profiles/custom-creator').flush({
      ...VALERIA_DTO,
      username: 'custom-creator',
      themeId: 'emerald-custom',
      socialLinks: [
        { platform: 'github', url: 'https://github.com/custom' },
        { platform: 'x', url: 'https://x.com/custom' },
      ],
    });
    for (const beacon of controller.match('/api/v1/analytics/visits')) {
      beacon.flush(null, statusOf(202));
    }
    const tplReq = controller.expectOne('/api/v1/templates/emerald-custom');
    tplReq.flush({
      id: 'emerald-custom',
      studioAlias: 'Emerald',
      name: 'Emerald Custom',
      description: 'Custom',
      category: 'DARK',
      isPremium: false,
      active: true,
      version: 1,
      previewImageUrl: 'https://assets.symbiolink.io/e.webp',
      tokens: {
        global: { fontFamily: 'Inter', backgroundColor: '#022C22', textColor: '#ECFDF5', accentColor: '#10B981' },
        card: { backgroundColor: '#064E3B', textColor: '#ECFDF5', borderWidth: '1px', borderColor: '#047857', borderRadius: '12px', shadow: 'none' },
        button: { variant: 'SOLID', backgroundColor: '#10B981', textColor: '#022C22', borderColor: '#10B981', borderWidth: '1px', borderRadius: '8px', hoverBackgroundColor: '#059669', hoverTextColor: '#FFFFFF', hoverBorderColor: '#059669', hoverScale: 1 },
        avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#10B981' },
        animation: { enabled: false, type: 'NONE', durationMs: 0 },
        backgroundMedia: null,
        customCssVariables: {},
      },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const anchors = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a[target="_blank"]'),
    );
    expect(anchors).toHaveLength(2);
    expect(anchors[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchors[0].getAttribute('href')).toBe('https://github.com/custom');
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'app-public-profile-header ul.channels--hero a',
      ),
    ).toHaveLength(2);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('app-composite-block-renderer a.row--featured'),
    ).not.toBeNull();
    const jsonLd = document.getElementById('symbiolink-jsonld');
    expect(jsonLd?.textContent).toContain('https://github.com/custom');
    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage') as HTMLElement;
    expect(stage.style.getPropertyValue('--theme-bg')).toBe('#022C22');
  });

  it('Given a 404 profile error, When rendered, Then Perfil no encontrado shows', () => {
    const response404: { status?: number } = {};
    const missing = setup({ username: 'missing-u', responseInit: response404 });
    missing.controller.expectOne('/api/v1/public/profiles/missing-u').flush(
      { code: 'ERR_PROFILE_NOT_FOUND_404', status: 404, title: 'Not Found', detail: 'Missing' },
      statusOf(404),
    );
    missing.fixture.detectChanges();
    expect(response404.status).toBe(404);
    expect((missing.fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Perfil no encontrado');
  });

  it('Given a 410 profile error, When rendered, Then suspended copy shows', () => {
    const response410: { status?: number } = {};
    const suspended = setup({ username: 'banned-u', responseInit: response410 });
    suspended.controller.expectOne('/api/v1/public/profiles/banned-u').flush(
      { code: 'ERR_PROFILE_SUSPENDED_410', status: 410, title: 'Gone', detail: 'Suspended' },
      statusOf(410),
    );
    suspended.fixture.detectChanges();
    expect(response410.status).toBe(410);
    expect((suspended.fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
      'Este perfil digital ya no se encuentra disponible',
    );
  });

  it('Given SSR platform with custom template, When rendered, Then TransferState stores template and SSR HTML applies theme tokens', () => {
    TestBed.configureTestingModule({
      imports: [PublicProfilePageContainerComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ username: 'ssr-creator' }) } } },
      ],
    });
    const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
    const controller = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    controller.expectOne('/api/v1/public/profiles/ssr-creator').flush({
      ...VALERIA_DTO,
      username: 'ssr-creator',
      themeId: 'aurora-ssr',
    });
    controller.expectOne('/api/v1/templates/aurora-ssr').flush({
      id: 'aurora-ssr',
      studioAlias: 'Aurora',
      name: 'Aurora SSR',
      description: 'Custom SSR',
      category: 'DARK',
      isPremium: true,
      active: true,
      version: 1,
      previewImageUrl: 'https://assets.symbiolink.io/a.webp',
      tokens: {
        global: { fontFamily: 'Inter', backgroundColor: '#1E1B4B', textColor: '#EEF2FF', accentColor: '#818CF8' },
        card: { backgroundColor: '#312E81', textColor: '#EEF2FF', borderWidth: '1px', borderColor: '#4338CA', borderRadius: '12px', shadow: 'none' },
        button: { variant: 'SOLID', backgroundColor: '#818CF8', textColor: '#1E1B4B', borderColor: '#818CF8', borderWidth: '1px', borderRadius: '8px', hoverBackgroundColor: '#6366F1', hoverTextColor: '#FFFFFF', hoverBorderColor: '#6366F1', hoverScale: 1 },
        avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#818CF8' },
        animation: { enabled: false, type: 'NONE', durationMs: 0 },
        backgroundMedia: null,
        customCssVariables: {},
      },
    });
    fixture.detectChanges();

    const transferState = TestBed.inject(TransferState);
    const key = makeStateKey<{ kind: string; template?: { id: string } }>('symbiolink.public-profile.ssr-creator');
    expect(transferState.get(key, { kind: '' }).template?.id).toBe('aurora-ssr');
    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage') as HTMLElement;
    expect(stage.style.getPropertyValue('--theme-bg')).toBe('#1E1B4B');
  });
});
