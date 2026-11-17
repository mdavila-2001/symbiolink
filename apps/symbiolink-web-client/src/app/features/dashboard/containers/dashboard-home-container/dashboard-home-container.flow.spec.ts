import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jwtAuthInterceptor } from '../../../../core/interceptors/jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from '../../../../core/interceptors/rfc9457-error.interceptor';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { statusOf } from '../../../../core/testing/http-fixtures';
import { fakeTokenPair } from '../../../../core/testing/jwt-fixtures';
import { DashboardHomeContainerComponent } from './dashboard-home-container.component';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);

function plan(tier: 'BASICO' | 'PRO') {
  const pro = tier === 'PRO';
  return {
    subscriptionId: 's1',
    accountId: 'a1',
    tier,
    name: pro ? 'Plan Profesional' : 'Plan Básico',
    status: 'ACTIVE',
    price: pro ? 9.99 : 0,
    currency: 'USD',
    currentPeriodStart: '2026-11-07T12:00:00Z',
    currentPeriodEnd: null,
    entitlements: {
      maxProfiles: pro ? 10 : 1,
      maxActiveLinks: pro ? -1 : 5,
      premiumTemplates: pro,
      removeBranding: pro,
      scheduledLinks: pro,
      advancedAnalytics: pro,
    },
  };
}

const REAL_PROFILES = [
  { id: 'prf-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' },
];

const REAL_LINKS = [1, 2, 3, 4, 5].map((position) => ({
  id: `lnk-${position}`,
  title: `Enlace real ${position}`,
  subtitle: 'Recurso real',
  targetUrl: `https://symbiolink.io/real-${position}`,
  position,
  isActive: true,
  clicksCount: position,
}));

async function flushStudioInit(
  controller: HttpTestingController,
  tier: 'BASICO' | 'PRO' = 'BASICO',
  links: readonly unknown[] = REAL_LINKS,
): Promise<void> {
  (await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'))).flush(plan(tier));
  (await vi.waitFor(() => controller.expectOne('/api/v1/profiles'))).flush(REAL_PROFILES);
  (await vi.waitFor(() => controller.expectOne('/api/v1/profiles/prf-1/links'))).flush(links);
}

async function render(signedIn = true) {
  await TestBed.configureTestingModule({
    imports: [DashboardHomeContainerComponent],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
      provideHttpClientTesting(),
    ],
  }).compileComponents();
  if (signedIn) {
    TestBed.inject(AuthStateService).establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
  }
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(DashboardHomeContainerComponent);
  fixture.detectChanges();
  return { fixture, navigate, controller: TestBed.inject(HttpTestingController) };
}

function root(fixture: ComponentFixture<DashboardHomeContainerComponent>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function pressFooterButton(fixture: ComponentFixture<DashboardHomeContainerComponent>, label: string): void {
  const button = Array.from(root(fixture).querySelectorAll('.sidebar__footer button')).find((candidate) =>
    candidate.textContent?.includes(label),
  );
  (button as HTMLButtonElement).click();
}

async function settled(fixture: ComponentFixture<DashboardHomeContainerComponent>, expected: string): Promise<void> {
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(root(fixture).textContent).toContain(expected);
  });
}

describe('DashboardHomeContainerComponent · real flows', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('Given a session, When the studio opens, Then it loads the real plan, profiles and links without demo nodes', async () => {
    const { fixture, controller } = await render();

    await flushStudioInit(controller, 'BASICO', []);

    await settled(fixture, 'Plan BASICO · $0.00 / mes');
    expect(root(fixture).textContent).toContain('Ana Dev');
    expect(root(fixture).textContent).not.toContain('Arquitectura Hexagonal en Java 27');
  });

  it('Given no session, When the studio opens, Then no request is made', async () => {
    const { controller } = await render(false);

    expect(controller.match('/api/v1/plans/me')).toHaveLength(0);
    expect(controller.match('/api/v1/profiles')).toHaveLength(0);
  });

  it('Given the Basic plan, When "Pasar al Plan Pro" is pressed, Then checkout session is created and user navigates to mock-checkout', async () => {
    const { fixture, navigate, controller } = await render();
    await flushStudioInit(controller, 'BASICO', REAL_LINKS);
    await settled(fixture, 'Plan BASICO');

    pressFooterButton(fixture, 'Pasar al Plan Pro');
    const checkout = await vi.waitFor(() => controller.expectOne('/api/v1/payments/checkout-sessions'));
    expect(checkout.request.method).toBe('POST');
    expect(checkout.request.body).toMatchObject({ planCode: 'PRO', billingPeriod: 'MONTHLY' });
    checkout.flush({
      paymentId: 'pay-pro-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'PENDING',
      checkoutUrl: 'http://localhost:4200/dashboard/payments/mock-checkout?payment_id=pay-pro-1',
      providerSessionId: 'mock_sess_1',
    });

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/dashboard/payments/mock-checkout?payment_id=pay-pro-1'),
    );
  });

  it('Given a duplicate pending checkout 409, When changing plan, Then the 409 is shown in the error banner', async () => {
    const { fixture, controller } = await render();
    await flushStudioInit(controller, 'BASICO', REAL_LINKS);
    await settled(fixture, 'Plan BASICO');

    pressFooterButton(fixture, 'Pasar al Plan Pro');
    (await vi.waitFor(() => controller.expectOne('/api/v1/payments/checkout-sessions'))).flush(
      { type: 'x', title: 'Duplicate Payment', status: 409, detail: 'pending payment exists', instance: '/', code: 'ERR_DUPLICATE_PENDING_PAYMENT_409', timestamp: 't', traceId: 'tr' },
      statusOf(409),
    );

    await settled(fixture, 'ERR_DUPLICATE_PENDING_PAYMENT_409');
  });

  it('Given a BASICO user toggling Ocultar marca, When backend answers 403 ERR_BRANDING_HIDE_REJECTED_403, Then upgrade modal opens', async () => {
    const { fixture, controller } = await render();
    await flushStudioInit(controller, 'BASICO', REAL_LINKS);
    await settled(fixture, 'Plan BASICO');

    const switchBtn = root(fixture).querySelector('#studio-hide-branding') as HTMLButtonElement | null;
    switchBtn?.click();
    (await vi.waitFor(() => controller.expectOne('/api/v1/profiles/prf-1/branding'))).flush(
      { type: 'x', title: 'Plan PRO requerido', status: 403, detail: 'Branding solo PRO/ENTERPRISE', instance: '/', code: 'ERR_BRANDING_HIDE_REJECTED_403', timestamp: 't', traceId: 'tr' },
      statusOf(403),
    );

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root(fixture).querySelector('app-quota-upgrade-modal')).toBeTruthy();
    });
  });

  it('Given a revoked token, When the plan request answers 401 and the refresh fails, Then the user is sent to /auth', async () => {
    const { fixture, navigate, controller } = await render();

    (await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'))).flush({}, statusOf(401));
    (await vi.waitFor(() => controller.expectOne('/api/v1/profiles'))).flush(REAL_PROFILES);
    (await vi.waitFor(() => controller.expectOne('/api/v1/profiles/prf-1/links'))).flush([]);
    (await vi.waitFor(() => controller.expectOne('/api/v1/auth/refresh'))).flush(
      { type: 'x', title: 'Invalid Refresh Token', status: 401, detail: 'invalid', instance: '/', code: 'ERR_INVALID_REFRESH_TOKEN_401', timestamp: 't', traceId: 'tr' },
      statusOf(401),
    );

    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(TestBed.inject(AuthStateService).isAuthenticated()).toBe(false);
    fixture.detectChanges();
  });

  it('Given a session, When "Cerrar sesión" is pressed, Then the server is told and the user goes to /auth', async () => {
    const { fixture, navigate, controller } = await render();
    await flushStudioInit(controller, 'BASICO', REAL_LINKS);
    await settled(fixture, 'Plan BASICO');

    pressFooterButton(fixture, 'Cerrar sesión');
    (await vi.waitFor(() => controller.expectOne('/api/v1/auth/logout'))).flush(null, statusOf(204));

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/auth'));
    expect(TestBed.inject(AuthStateService).isAuthenticated()).toBe(false);
  });

  it('Given a PRO session, When opening lifecycle modal and confirming cancellation, Then GET /payments/latest and POST /plans/cancel run and banner appears', async () => {
    const { fixture, controller } = await render();
    await flushStudioInit(controller, 'PRO', REAL_LINKS);
    await settled(fixture, 'Plan PRO · $9.99 / mes');

    const lifecycleBtn = Array.from(root(fixture).querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ciclo de vida y reembolsos'),
    ) as HTMLButtonElement | undefined;
    lifecycleBtn?.click();
    fixture.detectChanges();

    (await vi.waitFor(() => controller.expectOne('/api/v1/payments/latest?status=SUCCEEDED'))).flush({
      paymentId: 'pay-pro-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });
    await settled(fixture, '$9.99 USD');

    const cancelBtn = Array.from(root(fixture).querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cancelar suscripción a fin de ciclo'),
    ) as HTMLButtonElement | undefined;
    cancelBtn?.click();
    await settled(fixture, 'Confirmar cancelación');

    const confirmBtn = Array.from(root(fixture).querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmar cancelación'),
    ) as HTMLButtonElement | undefined;
    confirmBtn?.click();

    const cancelReq = await vi.waitFor(() => controller.expectOne('/api/v1/plans/cancel'));
    expect(cancelReq.request.method).toBe('POST');
    cancelReq.flush({ ...plan('PRO'), cancelAtPeriodEnd: true, currentPeriodEnd: '2026-12-07T12:00:00Z' });

    await settled(fixture, 'Tu plan termina el 2026-12-07');
    expect(root(fixture).textContent).toContain('Cancelación programada');
  });
});
