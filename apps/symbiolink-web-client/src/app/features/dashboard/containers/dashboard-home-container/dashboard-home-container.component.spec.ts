import {
  HttpResponse,
  provideHttpClient,
  withInterceptors,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../../app.routes';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { DashboardHomeContainerComponent } from './dashboard-home-container.component';

const TEMPLATE_CATALOG_URL = '/api/v1/templates';
const LINK_SOURCES_CATALOG_URL = '/api/v1/link-sources';

/** The themes and links tabs load catalogs: answer them locally so this spec never touches the network. */
const stubCatalogRequests: HttpInterceptorFn = (req, next) =>
  req.method === 'GET' && (req.url === TEMPLATE_CATALOG_URL || req.url === LINK_SOURCES_CATALOG_URL)
    ? of(new HttpResponse({ status: 200, body: [] }))
    : next(req);

async function render() {
  await TestBed.configureTestingModule({
    imports: [DashboardHomeContainerComponent],
    providers: [
      provideRouter(routes),
      provideHttpClient(withInterceptors([stubCatalogRequests])),
      provideHttpClientTesting(),
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(DashboardHomeContainerComponent);
  fixture.detectChanges();
  return { fixture, facade: TestBed.inject(WorkspaceFacadeService) };
}

function bannerButton(banner: Element | null, label: string): HTMLButtonElement | undefined {
  return Array.from(banner?.querySelectorAll('button') ?? []).find(
    (button) => button.textContent?.trim() === label,
  );
}

describe('DashboardHomeContainerComponent', () => {
  afterEach(() => {
    // Any request other than the stubbed catalog is a new, unplanned dependency on the backend.
    TestBed.inject(HttpTestingController).verify();
  });

  it.each([
    ['LOADING', 'app-skeleton-loader'],
    ['EMPTY', 'app-empty-state-card'],
    ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
    ['ERROR', 'app-problem-details-banner'],
    ['LOADED', 'app-link-create-form'],
  ] as const)('Given state %s, When rendered, Then %s shows', async (state, selector) => {
    const { fixture, facade } = await render();
    facade.viewState.set(state);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector(selector)).toBeTruthy();
  });

  it('Given the loaded dashboard, When rendered, Then it has one h1 naming the profile', async () => {
    const { fixture } = await render();
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');

    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given the seeded nodes, When rendered, Then one item card exists per node', async () => {
    const { fixture, facade } = await render();
    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('app-link-item-card');

    expect(cards).toHaveLength(facade.nodes().length);
  });

  it('Given the dashboard, When initialised, Then robots is noindex', async () => {
    await render();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('Given the loaded dashboard, When rendered, Then there is no KPI strip and the plan badge shows in the header', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).not.toContain('Visitas acumuladas');
    expect(root.querySelector('app-page-header app-badge')?.textContent?.trim()).toBe(
      'Plan BASICO · $0.00 / mes',
    );
  });

  it('Given the default LINKS tab, When rendered, Then 2-column layout renders editor and sticky live preview without inspector', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-link-create-form')).not.toBeNull();
    expect(root.querySelector('app-template-selector')).toBeNull();
    expect(root.querySelector('app-live-device-preview')).not.toBeNull();
    expect(root.querySelector('app-studio-inspector')).toBeNull();
    expect(root.querySelector('.studio__grid')?.classList.contains('studio__grid--two-col')).toBe(
      true,
    );
  });

  it('Given the header Copy Link action, When pressed, Then live status confirms public URL copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const copyBtn = Array.from(root.querySelectorAll('app-page-header button')).find((b) =>
      b.textContent?.includes('Copiar enlace'),
    ) as HTMLButtonElement | undefined;
    copyBtn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('https://symbiolink.io/valeria.arch');
    expect(root.querySelector('app-page-header')?.textContent).toContain('Enlace copiado');
  });

  it('Given the Themes nav button, When clicked, Then 2-column layout renders catalog and stage without inspector or duplicate branding card', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const themesButton = Array.from(root.querySelectorAll('button.nav__item')).find((button) =>
      button.textContent?.includes('Catálogo de temas'),
    );
    (themesButton as HTMLButtonElement | undefined)?.click();
    fixture.detectChanges();

    expect(root.querySelector('.studio__grid')?.classList.contains('studio__grid--two-col')).toBe(
      true,
    );
    expect(root.querySelector('app-template-selector')).not.toBeNull();
    expect(root.querySelector('app-link-create-form')).toBeNull();
    expect(root.querySelector('app-live-device-preview')).not.toBeNull();
    expect(root.querySelector('app-studio-inspector')).toBeNull();
    expect(root.querySelector('app-branding-control-card')).toBeNull();
  });

  it('Given BASICO user in THEMES, When previewing PRO theme, restoring, locking PRO apply, and applying free theme, Then stage and state behave cleanly', async () => {
    const { fixture, facade } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const clickNav = (label: string) => {
      const btn = Array.from(root.querySelectorAll('button.nav__item')).find((b) =>
        b.textContent?.includes(label),
      ) as HTMLButtonElement | undefined;
      btn?.click();
      fixture.detectChanges();
    };
    const findCard = (name: string) =>
      Array.from(root.querySelectorAll('app-template-card')).find((card) =>
        card.textContent?.includes(name),
      );
    clickNav('Catálogo de temas');

    findCard('Creator Vibrant')
      ?.querySelector<HTMLButtonElement>('app-button[data-action="preview"] button')
      ?.click();
    fixture.detectChanges();

    const phone = root.querySelector('[data-ui="phone-viewport"]') as HTMLElement | null;
    expect(facade.activeProfile().activeTemplateId).toBe('minimal');
    expect(facade.previewingTemplate()?.id).toBe('creator');
    expect(facade.viewState()).toBe('LOADED');
    expect(phone?.style.getPropertyValue('--theme-bg')).toBe('#FFF1F2');
    expect(root.querySelector('.stage-preview-banner')?.textContent).toContain('Creator Vibrant');

    const restoreBannerBtn = Array.from(root.querySelectorAll('.stage-preview-banner button')).find(
      (b) => b.textContent?.includes('Restaurar'),
    ) as HTMLButtonElement | undefined;
    restoreBannerBtn?.click();
    fixture.detectChanges();
    expect(facade.previewingTemplate()).toBeNull();
    expect(phone?.style.getPropertyValue('--theme-bg')).toBe('#FAF9F5');

    findCard('Dark Mode')
      ?.querySelector<HTMLButtonElement>('app-button[data-action="apply"] button')
      ?.click();
    fixture.detectChanges();
    expect(facade.activeProfile().activeTemplateId).toBe('dark');
    expect(root.querySelector('.theme-notice')?.textContent).toContain('Dark Mode');

    findCard('Creator Vibrant')
      ?.querySelector<HTMLButtonElement>('app-button[data-action="preview"] button')
      ?.click();
    fixture.detectChanges();
    clickNav('Árbol de enlaces');
    expect(facade.previewingTemplate()).toBeNull();
    expect(facade.customTemplateDraftTokens()).toBeNull();

    clickNav('Catálogo de temas');
    findCard('Creator Vibrant')
      ?.querySelector<HTMLButtonElement>('app-button[data-action="apply"] button')
      ?.click();
    fixture.detectChanges();
    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
    expect(facade.activeProfile().activeTemplateId).toBe('dark');
  });

  it('Given the dashboard, When rendered, Then no inline styles remain in the markup', async () => {
    const { fixture } = await render();

    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[style*="margin"]'),
    ).toHaveLength(0);
  });

  it('Given two link item cards, When the first is dragged and dropped onto the third, Then the facade reorders the nodes', async () => {
    const { fixture, facade } = await render();
    const initialIds = facade.nodes().map((n) => n.id);
    const articles = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'app-link-item-card article.card',
    );

    articles[0].dispatchEvent(new Event('dragstart'));
    fixture.detectChanges();
    articles[2].dispatchEvent(new Event('drop', { cancelable: true }));
    fixture.detectChanges();

    const updatedIds = facade.nodes().map((n) => n.id);
    expect(updatedIds[2]).toBe(initialIds[0]);
  });

  it('Given a PAST_DUE accountPlan in facade, When rendered, Then the subscription alert banner is displayed and opens the lifecycle modal', async () => {
    const { fixture, facade } = await render();
    facade.accountPlan.set({
      subscriptionId: 'sub-1',
      accountId: 'acc-1',
      tier: 'PRO',
      name: 'Plan Pro',
      status: 'PAST_DUE',
      price: 9.99,
      currency: 'USD',
      currentPeriodStart: '2026-11-01T10:00:00Z',
      currentPeriodEnd: null,
      entitlements: {
        maxProfiles: 10,
        maxActiveLinks: -1,
        premiumTemplates: true,
        removeBranding: true,
        scheduledLinks: true,
        advancedAnalytics: true,
      },
    });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const banner = root.querySelector('app-subscription-alert-banner [role="status"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Suscripción en periodo de gracia por impago');

    bannerButton(banner, 'Gestionar suscripción')?.click();
    fixture.detectChanges();

    const modal = root.querySelector('app-subscription-lifecycle-modal [role="dialog"]');
    expect(modal).not.toBeNull();
  });

  it('Given a PAST_DUE plan, When "Renovar" is pressed in the banner, Then the facade renews the current plan', async () => {
    const { fixture, facade } = await render();
    const renew = vi.spyOn(facade, 'renewCurrentPlan').mockResolvedValue();
    facade.accountPlan.set({
      subscriptionId: 'sub-1',
      accountId: 'acc-1',
      tier: 'PRO',
      name: 'Plan Profesional',
      status: 'PAST_DUE',
      price: 9.99,
      currency: 'USD',
      currentPeriodStart: '2026-11-01T10:00:00Z',
      currentPeriodEnd: '2026-12-01T10:00:00Z',
      entitlements: {
        maxProfiles: 10,
        maxActiveLinks: -1,
        premiumTemplates: true,
        removeBranding: true,
        scheduledLinks: true,
        advancedAnalytics: true,
      },
    });
    fixture.detectChanges();

    const banner = (fixture.nativeElement as HTMLElement).querySelector('app-subscription-alert-banner [role="status"]');
    bannerButton(banner, 'Renovar')?.click();

    expect(renew).toHaveBeenCalledTimes(1);
  });

  it('Given the Profile tab button, When clicked, Then 2-column layout renders profile details form, social links editor and preview without inspector', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const profileBtn = Array.from(root.querySelectorAll('button.nav__item')).find((button) =>
      button.textContent?.includes('Perfil y redes'),
    ) as HTMLButtonElement | undefined;
    profileBtn?.click();
    fixture.detectChanges();

    expect(root.querySelector('.studio__grid')?.classList.contains('studio__grid--two-col')).toBe(
      true,
    );
    expect(root.querySelector('app-profile-details-form')).not.toBeNull();
    expect(root.querySelector('app-social-links-editor')).not.toBeNull();
    expect(root.querySelector('app-live-device-preview')).not.toBeNull();
    expect(root.querySelector('app-studio-inspector')).toBeNull();
  });

  it('Given the Blocks tab button, When clicked, Then 3-column layout preserves editor, stage and inspector', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const blocksBtn = Array.from(root.querySelectorAll('button.nav__item')).find((button) =>
      button.textContent?.includes('Bloques de contenido'),
    ) as HTMLButtonElement | undefined;
    blocksBtn?.click();
    fixture.detectChanges();

    expect(root.querySelector('.studio__grid')?.classList.contains('studio__grid--two-col')).toBe(
      false,
    );
    expect(root.querySelector('app-live-device-preview')).not.toBeNull();
    expect(root.querySelector('app-studio-inspector')).not.toBeNull();
  });
});
