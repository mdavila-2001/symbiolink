import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../../../../core/config/api-config.token';
import type { AnalyticsDashboardDto } from '../../../../core/models/analytics-api.model';
import type { AccountPlanDto } from '../../../../core/models/plan.model';
import { localProblem } from '../../../../core/models/problem-details.model';
import { AnalyticsApiClient } from '../../../../core/services/analytics-api.client';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { AnalyticsStatsContainerComponent } from './analytics-stats-container.component';

const BASIC_PLAN: AccountPlanDto = {
  subscriptionId: 'sub-1',
  accountId: 'acc-1',
  tier: 'BASICO',
  name: 'Plan Básico',
  status: 'ACTIVE',
  price: 0,
  currency: 'USD',
  currentPeriodStart: '2026-11-10T00:00:00Z',
  currentPeriodEnd: null,
  entitlements: {
    maxProfiles: 1,
    maxActiveLinks: 5,
    premiumTemplates: false,
    removeBranding: false,
    scheduledLinks: false,
    advancedAnalytics: false,
  },
};

const DASHBOARD_RESPONSE: AnalyticsDashboardDto = {
  profileId: 'prf-valeria-01',
  todayVisits: 8,
  totalVisits: 120,
  todayClicks: 3,
  totalClicks: 44,
  links: [{ linkId: 'lnk-hexagonal-book', todayClicks: 3, totalClicks: 44 }],
  period: { from: '2026-11-11', to: '2026-11-17', totalVisits: 35, totalClicks: 14 },
  dailySeries: [
    { date: '2026-11-16', visits: 12, clicks: 4 },
    { date: '2026-11-17', visits: 23, clicks: 10 },
  ],
  topLinks: [{ linkId: 'lnk-hexagonal-book', clicks: 44 }],
};

describe('AnalyticsStatsContainerComponent', () => {
  let fixture: ComponentFixture<AnalyticsStatsContainerComponent>;
  let analyticsApi: AnalyticsApiClient;
  let facade: WorkspaceFacadeService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsStatsContainerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    }).compileComponents();

    analyticsApi = TestBed.inject(AnalyticsApiClient);
    facade = TestBed.inject(WorkspaceFacadeService);
    facade.accountPlan.set(BASIC_PLAN);
    vi.spyOn(analyticsApi, 'getDashboard').mockReturnValue(of(DASHBOARD_RESPONSE));

    fixture = TestBed.createComponent(AnalyticsStatsContainerComponent);
  });

  it('Given initialization, When loaded, Then noindex robots is set and KPI summary, daily chart, and top links render', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(TestBed.inject(Title).getTitle()).toContain('Analíticas');
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.kpi-grid')?.textContent).toContain('120');
    expect(root.querySelector('app-analytics-daily-chart')).not.toBeNull();
    expect(root.querySelector('app-analytics-top-links')?.textContent).toContain(
      'Arquitectura Hexagonal en Java 27',
    );
  });

  it('Given a BASICO account without advancedAnalytics, When selecting 30D preset, Then upgrade prompt opens instead of querying', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const getSpy = vi.spyOn(analyticsApi, 'getDashboard');
    const thirtyBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Últimos 30 días')) as HTMLButtonElement;
    thirtyBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-quota-upgrade-modal')).not.toBeNull();
    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  it('Given a PRO account with advancedAnalytics, When selecting 30D preset, Then dashboard reloads with 30-day range', async () => {
    facade.accountPlan.set({
      ...BASIC_PLAN,
      tier: 'PRO',
      entitlements: { ...BASIC_PLAN.entitlements, advancedAnalytics: true },
    });
    const getSpy = vi.spyOn(analyticsApi, 'getDashboard');

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const thirtyBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Últimos 30 días')) as HTMLButtonElement;
    thirtyBtn.click();
    await fixture.whenStable();

    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('Given an API error, When analytics fail, Then RFC 9457 error banner is shown', async () => {
    vi.spyOn(analyticsApi, 'getDashboard').mockReturnValue(
      throwError(() => localProblem(403, 'ERR_PROFILE_ACCESS_DENIED_403', 'Sin acceso al perfil')),
    );

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-problem-details-banner')).not.toBeNull();
  });

  it('Given ERR_ANALYTICS_PERIOD_RESTRICTED_403 from server, When analytics fail, Then quota upgrade modal opens', async () => {
    vi.spyOn(analyticsApi, 'getDashboard').mockReturnValue(
      throwError(() => localProblem(403, 'ERR_ANALYTICS_PERIOD_RESTRICTED_403', 'Periodo restringido')),
    );

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-quota-upgrade-modal')).not.toBeNull();
  });

  it('Given EMPTY analytics state, When Ir al estudio is clicked, Then router navigates to /dashboard', async () => {
    facade.activeProfileId.set('');
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const goBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Ir al estudio')) as HTMLButtonElement;
    goBtn.click();

    expect(navSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('Given unified sidebar on /dashboard/stats, When clicking Catálogo de temas, Then router navigates to /dashboard with tab query', async () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const themesBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button.nav__item'),
    ).find((b) => b.textContent?.includes('Catálogo de temas')) as HTMLButtonElement | undefined;
    themesBtn?.click();

    expect(navSpy).toHaveBeenCalledWith(['/dashboard'], { queryParams: { tab: 'THEMES' } });
  });
});
