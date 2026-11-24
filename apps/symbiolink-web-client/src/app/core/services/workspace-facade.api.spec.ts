import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jwtAuthInterceptor } from '../interceptors/jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from '../interceptors/rfc9457-error.interceptor';
import { Rfc9457ProblemError } from '../models/problem-details.model';
import type { AccountPlanDto } from '../models/plan.model';
import { statusOf } from '../testing/http-fixtures';
import { fakeTokenPair, TEST_ACCOUNT_ID } from '../testing/jwt-fixtures';
import { AuthStateService } from './auth-state.service';
import { WorkspaceFacadeService } from './workspace-facade.service';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);
const CREDENTIALS = { email: 'ana@symbio.io', password: 'a-very-long-passphrase' };
const REGISTER_COMMAND = { ...CREDENTIALS, username: 'ana_dev', displayName: 'Ana Dev' };

const BASIC_PLAN: AccountPlanDto = {
  subscriptionId: 's1', accountId: TEST_ACCOUNT_ID, tier: 'BASICO', name: 'Plan Básico', status: 'ACTIVE', price: 0,
  currency: 'USD', currentPeriodStart: '2026-11-07T12:00:00Z', currentPeriodEnd: null,
  entitlements: { maxProfiles: 1, maxActiveLinks: 5, premiumTemplates: false, removeBranding: false, scheduledLinks: false, advancedAnalytics: false },
};
const PRO_PLAN: AccountPlanDto = {
  ...BASIC_PLAN, tier: 'PRO', name: 'Plan Profesional', price: 9.99,
  entitlements: { ...BASIC_PLAN.entitlements, maxProfiles: 10, maxActiveLinks: -1, premiumTemplates: true },
};

function problem(status: number, code: string, title = 'Problem') {
  return { type: 'https://errors.symbiolink.io/v1/x', title, status, detail: `${code} detail`, instance: '/x', code, timestamp: 't', traceId: 'tr' };
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return {
    facade: TestBed.inject(WorkspaceFacadeService),
    auth: TestBed.inject(AuthStateService),
    controller: TestBed.inject(HttpTestingController),
  };
}

function next(controller: HttpTestingController, url: string): Promise<TestRequest> {
  return vi.waitFor(() => controller.expectOne(url), { timeout: 3000 });
}

async function flushProfileExtras(
  controller: HttpTestingController,
  profileId = 'prf-real-1',
  analyticsLinks: readonly { linkId: string; targetType?: 'LINK' | 'SOCIAL'; todayClicks: number; totalClicks: number }[] = [],
): Promise<void> {
  (await next(controller, `/api/v1/profiles/${profileId}/social-links`)).flush({
    profileId,
    socialLinks: [],
  });
  (await next(controller, `/api/v1/profiles/${profileId}/blocks`)).flush([]);
  const totalClicks = analyticsLinks.reduce((sum, item) => sum + item.totalClicks, 0);
  const todayClicks = analyticsLinks.reduce((sum, item) => sum + item.todayClicks, 0);
  (await next(controller, `/api/v1/analytics/profiles/${profileId}/dashboard`)).flush({
    profileId,
    todayVisits: 0,
    totalVisits: 0,
    todayClicks,
    totalClicks,
    standardLinkClicks: analyticsLinks
      .filter((i) => i.targetType !== 'SOCIAL')
      .reduce((s, i) => s + i.totalClicks, 0),
    socialLinkClicks: analyticsLinks
      .filter((i) => i.targetType === 'SOCIAL')
      .reduce((s, i) => s + i.totalClicks, 0),
    links: analyticsLinks,
    period: { from: '2026-11-01', to: '2026-11-07', totalVisits: 0, totalClicks },
    dailySeries: [],
    topLinks: analyticsLinks.map((i) => ({ linkId: i.linkId, targetType: i.targetType ?? 'LINK', clicks: i.totalClicks })),
  });
}

describe('WorkspaceFacadeService · recordProblem', () => {
  beforeEach(() => sessionStorage.clear());

  it.each([
    ['ERR_PROFILE_QUOTA_403', 'PROFILE_LIMIT_REACHED'],
    ['ERR_LINK_QUOTA_403', 'LINK_LIMIT_REACHED'],
    ['ERR_TEMPLATE_QUOTA_403', 'PREMIUM_THEME_REQUIRED'],
  ])('Given a 403 %s, When recorded, Then the view locks on %s', (code, reason) => {
    const { facade } = setup();

    facade.recordProblem(new Rfc9457ProblemError(problem(403, code, 'Limit'), undefined, 'service'));

    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
    expect(facade.quotaLockContext().reason).toBe(reason);
    expect(facade.quotaLockContext().title).toBe('Limit');
    expect(facade.lastProblemDetails().code).toBe(code);
  });

  it.each([
    [403, 'ERR_PROFILE_ACCESS_DENIED_403'],
    [409, 'ERR_USERNAME_TAKEN_409'],
    [423, 'ERR_ACCOUNT_LOCKED_423'],
    [500, 'ERR_INTERNAL_500'],
  ])('Given a %s %s, When recorded, Then the view shows the error banner with the real problem', (status, code) => {
    const { facade } = setup();

    facade.recordProblem(new Rfc9457ProblemError(problem(status, code), undefined, 'service'));

    expect(facade.viewState()).toBe('ERROR');
    expect(facade.lastProblemDetails().code).toBe(code);
  });

  it('Given an unexpected non-http error, When recorded, Then it becomes a client error banner', () => {
    const { facade } = setup();

    facade.recordProblem(new Error('boom'));

    expect(facade.viewState()).toBe('ERROR');
    expect(facade.lastProblemDetails().code).toBe('ERR_UNEXPECTED_CLIENT');
  });
});

describe('WorkspaceFacadeService · account flows', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('Given credentials, When signing in, Then it logs in and loads the real plan', async () => {
    const { facade, auth, controller } = setup();

    const done = facade.signIn(CREDENTIALS);
    (await next(controller, '/api/v1/auth/login')).flush(fakeTokenPair(NOW + 900_000));
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    await done;

    expect(auth.isAuthenticated()).toBe(true);
    expect(facade.quota()).toMatchObject({ planCode: 'BASICO', maxProfiles: 1, maxActiveLinks: 5, monthlyPriceLabel: '$0.00 / mes' });
    expect(facade.viewState()).toBe('LOADED');
  });

  it('Given a new user, When completing onboarding, Then register, login, profile, username and plan are chained in order', async () => {
    const { facade, controller } = setup();

    const done = facade.completeOnboarding(REGISTER_COMMAND);
    const register = await next(controller, '/api/v1/auth/register');
    expect(register.request.body).toEqual(CREDENTIALS);
    register.flush({ accountId: TEST_ACCOUNT_ID, email: CREDENTIALS.email, role: 'ROLE_USER', status: 'ACTIVE' });
    (await next(controller, '/api/v1/auth/login')).flush(fakeTokenPair(NOW + 900_000));
    const create = await next(controller, '/api/v1/profiles');
    expect(create.request.body).toEqual({ displayName: 'Ana Dev' });
    expect(create.request.headers.get('Authorization')).toMatch(/^Bearer /);
    create.flush({ id: 'prf-1', username: null, displayName: 'Ana Dev', status: 'PENDING' });
    const claim = await next(controller, '/api/v1/profiles/prf-1/claim-username');
    expect(claim.request.body).toEqual({ username: 'ana_dev' });
    claim.flush({ id: 'prf-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' });
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    await done;

    expect(facade.profiles()).toHaveLength(1);
    expect(facade.activeProfile()).toMatchObject({ id: 'prf-1', username: 'ana_dev', displayName: 'Ana Dev', accountId: TEST_ACCOUNT_ID });
    expect(facade.quota().planCode).toBe('BASICO');
    expect(facade.viewState()).toBe('LOADED');
    controller.verify();
  });

  it('Given ms-profile has not projected the entitlements yet, When creating the profile, Then it waits and retries', async () => {
    const { facade, controller } = setup();

    const done = facade.completeOnboarding(REGISTER_COMMAND);
    (await next(controller, '/api/v1/auth/register')).flush({ accountId: TEST_ACCOUNT_ID, email: CREDENTIALS.email, role: 'ROLE_USER', status: 'ACTIVE' });
    (await next(controller, '/api/v1/auth/login')).flush(fakeTokenPair(NOW + 900_000));
    (await next(controller, '/api/v1/profiles')).flush(problem(409, 'ERR_ENTITLEMENTS_NOT_READY_409'), statusOf(409));
    await vi.advanceTimersByTimeAsync(5000);
    (await next(controller, '/api/v1/profiles')).flush({ id: 'prf-1', username: null, displayName: 'Ana Dev', status: 'PENDING' });
    (await next(controller, '/api/v1/profiles/prf-1/claim-username')).flush({ id: 'prf-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' });
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);

    await expect(done).resolves.toBeUndefined();
  });

  it('Given an email already registered, When completing onboarding, Then it fails with the 409 and nothing else is called', async () => {
    const { facade, controller } = setup();

    const done = facade.completeOnboarding(REGISTER_COMMAND);
    const failure = done.catch((error: unknown) => error);
    (await next(controller, '/api/v1/auth/register')).flush(problem(409, 'ERR_EMAIL_ALREADY_EXISTS_409'), statusOf(409));

    const error = await failure;
    expect(error).toBeInstanceOf(Rfc9457ProblemError);
    expect((error as Rfc9457ProblemError).problem.code).toBe('ERR_EMAIL_ALREADY_EXISTS_409');
    controller.expectNone('/api/v1/auth/login');
  });

  it('Given the subscription is not ready, When loading the plan, Then it retries after the default delay', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.loadAccountPlan();
    (await next(controller, '/api/v1/plans/me')).flush(problem(409, 'ERR_SUBSCRIPTION_NOT_READY_409'), statusOf(409));
    await vi.advanceTimersByTimeAsync(5000);
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);

    await done;
    expect(facade.quota().planCode).toBe('BASICO');
  });

  it('Given the PRO plan with unlimited links, When loaded, Then the quota is infinite', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.loadAccountPlan();
    (await next(controller, '/api/v1/plans/me')).flush(PRO_PLAN);
    await done;

    expect(facade.quota()).toMatchObject({ planCode: 'PRO', maxProfiles: 10, maxActiveLinks: Number.POSITIVE_INFINITY, monthlyPriceLabel: '$9.99 / mes' });
  });

  it('Given a BASICO downgrade request, When changing plan, Then POST /plans/downgrade updates the quota', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.viewState.set('QUOTA_LOCKED_403');

    const done = facade.changePlan('BASICO');
    const request = await next(controller, '/api/v1/plans/downgrade');
    expect(request.request.method).toBe('POST');
    request.flush(BASIC_PLAN);
    await done;

    expect(facade.quota().planCode).toBe('BASICO');
    expect(facade.viewState()).toBe('LOADED');
  });

  it.each(['PRO', 'ULTRA'] as const)(
    'Given an upgrade request to %s, When changing plan, Then POST /payments/checkout-sessions starts checkout',
    async (target) => {
      const { facade, auth, controller } = setup();
      const router = TestBed.inject(Router);
      const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

      const done = facade.changePlan(target);
      const req = await next(controller, '/api/v1/payments/checkout-sessions');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toMatchObject({ planCode: target, billingPeriod: 'MONTHLY' });
      req.flush({
        paymentId: 'pay-99',
        planCode: target,
        billingPeriod: 'MONTHLY',
        amountMinor: target === 'PRO' ? 999 : 2999,
        currency: 'USD',
        status: 'PENDING',
        checkoutUrl: `http://localhost:4200/dashboard/payments/mock-checkout?payment_id=pay-99&plan=${target}`,
        providerSessionId: 'mock_sess_99',
      });
      await done;

      expect(navSpy).toHaveBeenCalledWith(
        `/dashboard/payments/mock-checkout?payment_id=pay-99&plan=${target}`,
      );
    },
  );

  it('Given a PAST_DUE PRO plan, When renewing, Then a MONTHLY checkout for PRO starts', async () => {
    const { facade, auth, controller } = setup();
    const navSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set({ ...PRO_PLAN, status: 'PAST_DUE' });

    const done = facade.renewCurrentPlan();
    const req = await next(controller, '/api/v1/payments/checkout-sessions');
    expect(req.request.body).toMatchObject({ planCode: 'PRO', billingPeriod: 'MONTHLY' });
    req.flush({
      paymentId: 'pay-renew', planCode: 'PRO', billingPeriod: 'MONTHLY', amountMinor: 999, currency: 'USD',
      status: 'PENDING', checkoutUrl: 'http://localhost:4200/dashboard/payments/mock-checkout?payment_id=pay-renew&plan=PRO',
      providerSessionId: 'mock_sess_renew',
    });
    await done;

    expect(navSpy).toHaveBeenCalledWith('/dashboard/payments/mock-checkout?payment_id=pay-renew&plan=PRO');
  });

  it('Given a BASICO plan, When renewing, Then no checkout is started', async () => {
    const { facade, controller } = setup();
    facade.accountPlan.set(BASIC_PLAN);

    await facade.renewCurrentPlan();

    controller.expectNone('/api/v1/payments/checkout-sessions');
  });

  it('Given a duplicate pending payment 409, When starting checkout, Then ERROR state surfaces cleanly', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const failure = facade.changePlan('PRO').catch((error: unknown) => error);
    (await next(controller, '/api/v1/payments/checkout-sessions')).flush(
      problem(409, 'ERR_DUPLICATE_PENDING_PAYMENT_409'),
      statusOf(409),
    );

    const error = await failure;
    facade.recordProblem(error);
    expect(facade.viewState()).toBe('ERROR');
    expect(facade.lastProblemDetails().code).toBe('ERR_DUPLICATE_PENDING_PAYMENT_409');
  });

  it('Given checkout return with SUCCEEDED payment, When reconciled, Then plan and workspace sync to PRO', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.reconcileAfterCheckoutReturn('pay-ok-1');
    (await next(controller, '/api/v1/payments/pay-ok-1')).flush({
      paymentId: 'pay-ok-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });
    (await next(controller, '/api/v1/plans/me')).flush(PRO_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);
    await done;

    expect(facade.quota().planCode).toBe('PRO');
    expect(facade.viewState()).toBe('LOADED');
  });

  it('Given eventual consistency after SUCCEEDED checkout, When first plan read is BASICO, Then GET /plans/me retries until PRO', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.reconcileAfterCheckoutReturn('pay-ok-lag');
    (await next(controller, '/api/v1/payments/pay-ok-lag')).flush({
      paymentId: 'pay-ok-lag',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);
    (await next(controller, '/api/v1/plans/me')).flush(PRO_PLAN);
    await done;

    expect(facade.quota().planCode).toBe('PRO');
  });

  it.each([
    ['ERR_LINK_SCHEDULE_REJECTED_403', 'SCHEDULED_LINKS_REQUIRED'],
    ['ERR_BRANDING_HIDE_REJECTED_403', 'REMOVE_BRANDING_REQUIRED'],
    ['ERR_TEMPLATE_SELECTION_REJECTED_403', 'PREMIUM_THEME_REQUIRED'],
  ] as const)(
    'Given 403 %s from ms-profile PRO capability, When recorded, Then QUOTA_LOCKED_403 opens for %s',
    (code, reason) => {
      const { facade } = setup();

      facade.recordProblem(new Rfc9457ProblemError(problem(403, code, 'Upgrade'), undefined, 'service'));

      expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
      expect(facade.quotaLockContext().reason).toBe(reason);
    },
  );

  it('Given an authenticated PRO session, When scheduling link, hiding branding and selecting theme, Then ms-profile endpoints update signals', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.profiles.set([
      {
        id: 'prf-real-1',
        accountId: TEST_ACCOUNT_ID,
        username: 'ana_dev',
        displayName: 'Ana Dev',
        roleTitle: 'Creador',
        bio: '',
        avatarUrl: '/assets/valeria-portrait.svg',
        locationLabel: '',
        status: 'ACTIVE',
        activeTemplateId: 'minimal',
        hideBranding: false,
        totalViews: 0,
        totalClicks: 0,
      },
    ]);
    facade.activeProfileId.set('prf-real-1');

    facade.toggleHideBranding(true);
    const brandReq = await next(controller, '/api/v1/profiles/prf-real-1/branding');
    expect(brandReq.request.method).toBe('PATCH');
    expect(brandReq.request.body).toEqual({ hideBranding: true });
    brandReq.flush({ id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE', hideBranding: true });
    await vi.waitFor(() => expect(facade.activeProfile().hideBranding).toBe(true));

    const creator = facade.activeTheme();
    facade.selectTemplate({ ...creator, id: 'creator', isPremium: true });
    const tplReq = await next(controller, '/api/v1/profiles/prf-real-1/template');
    expect(tplReq.request.method).toBe('PATCH');
    expect(tplReq.request.body).toEqual({ themeId: 'creator' });
    tplReq.flush({ id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE', themeId: 'creator' });
    await vi.waitFor(() => expect(facade.activeProfile().activeTemplateId).toBe('creator'));

    facade.nodes.set([
      {
        id: 'lnk-1',
        kind: 'LINK',
        title: 'Demo',
        subtitle: '',
        targetUrl: 'https://ana.dev',
        redirectSlug: '/go/lnk-1',
        actionLabel: 'Abrir',
        position: 1,
        isActive: true,
        isQuotaLocked: false,
        clicksCount: 0,
        scheduleLabel: undefined,
      },
    ]);
    facade.scheduleLinkNode({
      id: 'lnk-1',
      scheduleStart: '2026-11-20T10:00:00Z',
      scheduleEnd: '2026-11-25T10:00:00Z',
    });
    const schReq = await next(controller, '/api/v1/profiles/prf-real-1/links/lnk-1/schedule');
    expect(schReq.request.method).toBe('PATCH');
    schReq.flush({
      id: 'lnk-1',
      title: 'Demo',
      targetUrl: 'https://ana.dev',
      position: 1,
      isActive: true,
      scheduleStart: '2026-11-20T10:00:00Z',
      scheduleEnd: '2026-11-25T10:00:00Z',
    });
    await vi.waitFor(() => {
      const first = facade.nodes()[0];
      expect(first?.kind === 'LINK' ? first.scheduleLabel : undefined).toBe('Programado');
    });
  });

  it('Given an open session, When signing out, Then the server is told, the session ends and the demo profile returns', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.signOut();
    (await next(controller, '/api/v1/auth/logout')).flush(null, statusOf(204));
    await done;

    expect(auth.isAuthenticated()).toBe(false);
    expect(facade.activeProfile().username).toBe('valeria.arch');
  });

  it('Given an authenticated studio, When syncAccountPlan runs, Then real profile links replace demo nodes and CRUD calls ms-profile', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const synced = facade.syncAccountPlan();
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);
    await synced;

    expect(facade.activeProfile().username).toBe('ana_dev');
    expect(facade.nodes()).toEqual([]);

    facade.addLinkNode({ title: 'Portfolio', subtitle: 'Trabajos', targetUrl: 'https://ana.dev' });
    const createReq = await next(controller, '/api/v1/profiles/prf-real-1/links');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({
      id: 'lnk-real-1',
      title: 'Portfolio',
      subtitle: 'Trabajos',
      targetUrl: 'https://ana.dev',
      position: 1,
      isActive: true,
    });
    await vi.waitFor(() => expect(facade.nodes()).toHaveLength(1));

    facade.updateLinkNode({
      id: 'lnk-real-1',
      title: 'Portfolio 2026',
      subtitle: 'Actualizado',
      targetUrl: 'https://ana.dev/2026',
    });
    const patchReq = await next(controller, '/api/v1/profiles/prf-real-1/links/lnk-real-1');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({
      id: 'lnk-real-1',
      title: 'Portfolio 2026',
      subtitle: 'Actualizado',
      targetUrl: 'https://ana.dev/2026',
      position: 1,
      isActive: true,
    });
    await vi.waitFor(() => expect(facade.nodes()[0]?.title).toBe('Portfolio 2026'));

    facade.deactivateNode('lnk-real-1');
    const deactivateReq = await next(controller, '/api/v1/profiles/prf-real-1/links/lnk-real-1/deactivate');
    expect(deactivateReq.request.method).toBe('POST');
    deactivateReq.flush(null);
    await vi.waitFor(() => expect(facade.nodes()[0]?.isActive).toBe(false));

    facade.activateNode('lnk-real-1');
    const activateReq = await next(controller, '/api/v1/profiles/prf-real-1/links/lnk-real-1/activate');
    expect(activateReq.request.method).toBe('POST');
    activateReq.flush(null);
    await vi.waitFor(() => expect(facade.nodes()[0]?.isActive).toBe(true));

    facade.removeNode('lnk-real-1');
    const deleteReq = await next(controller, '/api/v1/profiles/prf-real-1/links/lnk-real-1');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    await vi.waitFor(() => expect(facade.nodes()).toHaveLength(0));
    controller.verify();
  });

  it('Given a 403 ERR_LINK_QUOTA_403 from ms-profile, When creating a link, Then QUOTA_LOCKED_403 opens', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.activeProfileId.set('prf-real-1');

    facade.addLinkNode({ title: 'Sexto', subtitle: 'Limite', targetUrl: 'https://ana.dev/6' });
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush(
      problem(403, 'ERR_LINK_QUOTA_403', 'Límite alcanzado'),
      statusOf(403),
    );

    await vi.waitFor(() => expect(facade.viewState()).toBe('QUOTA_LOCKED_403'));
    expect(facade.quotaLockContext().reason).toBe('LINK_LIMIT_REACHED');
  });

  it('Given a reloaded PRO session without cached payment, When ensureLatestPaidPaymentLoaded runs, Then GET /payments/latest populates refundEstimate', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);
    facade.quota.set({ ...facade.quota(), planCode: 'PRO' });

    const done = facade.ensureLatestPaidPaymentLoaded();
    const req = await next(controller, '/api/v1/payments/latest?status=SUCCEEDED');
    expect(req.request.method).toBe('GET');
    req.flush({
      paymentId: 'pay-recovered-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });
    await done;

    expect(facade.refundEstimate()).toMatchObject({
      eligible: true,
      policy: 'FULL_100_PERCENT',
      amountMinor: 999,
      refundMinor: 999,
    });
  });

  it('Given an authenticated PRO user with no payment record (404), When ensureLatestPaidPaymentLoaded runs, Then it clears loading without erroring', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);
    facade.quota.set({ ...facade.quota(), planCode: 'PRO' });

    const done = facade.ensureLatestPaidPaymentLoaded();
    (await next(controller, '/api/v1/payments/latest?status=SUCCEEDED')).flush(
      problem(404, 'ERR_PAYMENT_NOT_FOUND_404', 'Not found'),
      statusOf(404),
    );
    await done;

    expect(facade.loadingLatestPayment()).toBe(false);
    expect(facade.refundEstimate()).toBeUndefined();
    expect(facade.viewState()).not.toBe('ERROR');
  });

  it('Given an active PRO plan, When cancelSubscriptionAtPeriodEnd runs, Then POST /plans/cancel updates cancelAtPeriodEnd and end date', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);

    const done = facade.cancelSubscriptionAtPeriodEnd();
    const cancelReq = await next(controller, '/api/v1/plans/cancel');
    expect(cancelReq.request.method).toBe('POST');
    expect(cancelReq.request.body).toBeNull();
    cancelReq.flush({
      ...PRO_PLAN,
      cancelAtPeriodEnd: true,
      currentPeriodEnd: '2026-12-07T12:00:00Z',
    });
    await done;

    expect(facade.isCancelAtPeriodEnd()).toBe(true);
    expect(facade.currentPeriodEnd()).toBe('2026-12-07T12:00:00Z');
  });

  it('Given an eligible PRO payment, When requestPaymentRefund runs, Then POST /refund executes, plan returns to BASICO and cascade notice appears', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);
    facade.quota.set({ ...facade.quota(), planCode: 'PRO' });
    facade.lastPayment.set({
      paymentId: 'pay-refund-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });

    const done = facade.requestPaymentRefund();
    const refundReq = await next(controller, '/api/v1/payments/pay-refund-1/refund');
    expect(refundReq.request.method).toBe('POST');
    expect(refundReq.request.body).toBeNull();
    refundReq.flush({
      paymentId: 'pay-refund-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      refundedAmountMinor: 999,
      currency: 'USD',
      status: 'REFUNDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });

    await vi.advanceTimersByTimeAsync(1000);
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE', hideBranding: false, activeTemplateId: 'minimal' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);
    await done;

    expect(facade.quota().planCode).toBe('BASICO');
    expect(facade.downgradeCascadeNotice()).toContain('$9.99 USD');

    facade.dismissDowngradeCascadeNotice();
    expect(facade.downgradeCascadeNotice()).toBeUndefined();
    controller.verify();
  });

  it('Given a previously PRO session, When loadAccountPlan returns BASICO after cycle end, Then downgradeCascadeNotice is set', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);

    const done = facade.loadAccountPlan();
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    await done;

    expect(facade.downgradeCascadeNotice()).toContain('Plan Básico');
  });

  it('Given eventual cascade delay in ms-profile after refund, When activeProfile still has hideBranding true, Then requestPaymentRefund polls until hideBranding resets', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.accountPlan.set(PRO_PLAN);
    facade.quota.set({ ...facade.quota(), planCode: 'PRO' });
    facade.lastPayment.set({
      paymentId: 'pay-lag-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });

    const done = facade.requestPaymentRefund();
    (await next(controller, '/api/v1/payments/pay-lag-1/refund')).flush({
      paymentId: 'pay-lag-1',
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      refundedAmountMinor: 999,
      currency: 'USD',
      status: 'REFUNDED',
      paidAt: new Date(NOW - 3_600_000).toISOString(),
      createdAt: new Date(NOW - 3_660_000).toISOString(),
    });

    await vi.advanceTimersByTimeAsync(1000);
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE', hideBranding: true, activeTemplateId: 'creator' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);

    await vi.advanceTimersByTimeAsync(1000);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE', hideBranding: false, activeTemplateId: 'minimal' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([]);
    await flushProfileExtras(controller);
    await done;

    expect(facade.activeProfile().hideBranding).toBe(false);
    expect(facade.activeProfile().activeTemplateId).toBe('minimal');
    controller.verify();
  });

  it('Given authenticated studio, When updating details, uploading deduplicated avatar, and saving social links, Then all real API calls execute and update signals', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.profiles.set([
      {
        id: 'prf-real-1',
        accountId: TEST_ACCOUNT_ID,
        username: 'ana_dev',
        displayName: 'Ana Dev',
        roleTitle: 'Creator',
        bio: 'Initial',
        avatarUrl: '/assets/valeria-portrait.svg',
        locationLabel: '',
        status: 'ACTIVE',
        activeTemplateId: 'minimal',
        totalViews: 0,
        totalClicks: 0,
      },
    ]);
    facade.activeProfileId.set('prf-real-1');

    const detailsDone = facade.updateProfileDetails({ displayName: 'Ana Pro', bio: 'Updated Bio' });
    (await next(controller, '/api/v1/profiles/prf-real-1/details')).flush({
      id: 'prf-real-1',
      username: 'ana_dev',
      displayName: 'Ana Pro',
      bio: 'Updated Bio',
      status: 'ACTIVE',
    });
    await detailsDone;
    expect(facade.activeProfile().displayName).toBe('Ana Pro');
    expect(facade.activeProfile().bio).toBe('Updated Bio');

    const file = new File(['png-bytes'], 'me.png', { type: 'image/png' });
    const uploadDone = facade.uploadAndApplyAvatar(file);
    (await next(controller, '/api/v1/media/upload')).flush({
      assetId: 'ast-1',
      profileId: 'prf-real-1',
      path: '/media/prf-real-1/me.webp',
      url: 'https://cdn.symbiolink.local/me.webp?X-Amz-Expires=900',
      urlExpiresInSeconds: 900,
      publicUrl: '/api/v1/media/files/prf-real-1/me.webp',
      mimeType: 'image/webp',
      sizeBytes: 1024,
      deduplicated: true,
    });
    const avatarRequest = await next(controller, '/api/v1/profiles/prf-real-1/avatar');
    // Se guarda la dirección estable, nunca la URL firmada que vence a los 15 minutos.
    expect(avatarRequest.request.body).toEqual({ avatarUrl: '/api/v1/media/files/prf-real-1/me.webp' });
    avatarRequest.flush({
      id: 'prf-real-1',
      username: 'ana_dev',
      displayName: 'Ana Pro',
      bio: 'Updated Bio',
      avatarUrl: '/api/v1/media/files/prf-real-1/me.webp',
      status: 'ACTIVE',
    });
    await uploadDone;
    expect(facade.activeProfile().avatarUrl).toBe('/api/v1/media/files/prf-real-1/me.webp');
    expect(facade.avatarNotice()).toContain('SHA-256');

    const socialsDone = facade.saveSocialLinks([
      { platform: 'github', url: 'https://github.com/anadev' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/social-links')).flush({
      profileId: 'prf-real-1',
      socialLinks: [{ platform: 'github', url: 'https://github.com/anadev' }],
    });
    await socialsDone;
    expect(facade.socialLinks()).toEqual([
      { platform: 'github', url: 'https://github.com/anadev' },
    ]);
    controller.verify();
  });

  it('Given a PRO session, When creating an additional profile and managing blocks, Then profiles and blocks update cleanly', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.quota.set({
      planCode: 'PRO',
      usedProfiles: 1,
      maxProfiles: 10,
      usedActiveLinks: 0,
      maxActiveLinks: Number.POSITIVE_INFINITY,
      monthlyPriceLabel: '$9.99 / mes',
    });
    expect(facade.requestSecondProfileCreation()).toBe(true);

    const createProfilePromise = facade.createAdditionalProfile('Marca Studio', 'marcastudio');
    const createReq = await next(controller, '/api/v1/profiles');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'prf-2', username: null, displayName: 'Marca Studio', status: 'PENDING' });
    const claimReq = await next(controller, '/api/v1/profiles/prf-2/claim-username');
    claimReq.flush({ id: 'prf-2', username: 'marcastudio', displayName: 'Marca Studio', status: 'ACTIVE' });
    (await next(controller, '/api/v1/profiles/prf-2/links')).flush([]);
    await flushProfileExtras(controller, 'prf-2');
    await createProfilePromise;
    expect(facade.activeProfileId()).toBe('prf-2');

    const blockCreate = facade.createContentBlock({
      type: 'HEADER',
      sortOrder: 0,
      configuration: '{"heading":"Servicios"}',
    });
    (await next(controller, '/api/v1/profiles/prf-2/blocks')).flush({
      id: 'blk-1',
      profileId: 'prf-2',
      parentBlockId: null,
      type: 'HEADER',
      sortOrder: 0,
      active: true,
      configuration: '{"heading":"Servicios"}',
    });
    await blockCreate;
    expect(facade.blocks()).toHaveLength(1);

    const blockUpdate = facade.updateContentBlock('blk-1', { active: false });
    (await next(controller, '/api/v1/profiles/prf-2/blocks/blk-1')).flush({
      id: 'blk-1',
      profileId: 'prf-2',
      parentBlockId: null,
      type: 'HEADER',
      sortOrder: 0,
      active: false,
      configuration: '{"heading":"Servicios"}',
    });
    await blockUpdate;
    expect(facade.blocks()[0].active).toBe(false);

    const reorderPromise = facade.reorderContentBlocks(['blk-1']);
    (await next(controller, '/api/v1/profiles/prf-2/blocks/reorder')).flush([facade.blocks()[0]]);
    await reorderPromise;

    const uploadImg = facade.uploadBlockImage(new File(['img'], 'b.png', { type: 'image/png' }));
    (await next(controller, '/api/v1/media/upload')).flush({
      assetId: 'ast-2',
      profileId: 'prf-2',
      path: '/media/b.webp',
      url: 'https://cdn.local/b.webp',
      urlExpiresInSeconds: 900,
      publicUrl: '/api/v1/media/files/acc/prf-2/b.webp',
      mimeType: 'image/webp',
      sizeBytes: 256,
      deduplicated: false,
    });
    await uploadImg;
    expect(facade.lastUploadedBlockImageUrl()).toBe('/api/v1/media/files/acc/prf-2/b.webp');

    const blockDelete = facade.deleteContentBlock('blk-1');
    (await next(controller, '/api/v1/profiles/prf-2/blocks/blk-1')).flush(null);
    await blockDelete;
    expect(facade.blocks()).toHaveLength(0);
    controller.verify();
  });

  it('Given recorded analytics for both LINK and SOCIAL targets, When syncAccountPlan runs, Then clicks hydrate into nodes and clicksByTargetId', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const done = facade.syncAccountPlan();
    (await next(controller, '/api/v1/plans/me')).flush(BASIC_PLAN);
    (await next(controller, '/api/v1/profiles')).flush([
      { id: 'prf-real-1', username: 'ana_dev', displayName: 'Ana Dev', status: 'ACTIVE' },
    ]);
    (await next(controller, '/api/v1/profiles/prf-real-1/links')).flush([
      {
        id: 'lnk-real-1',
        title: 'Docs',
        subtitle: 'Arquitectura',
        targetUrl: 'https://docs.symbiolink.io',
        position: 1,
        isActive: true,
      },
    ]);
    await flushProfileExtras(controller, 'prf-real-1', [
      { linkId: 'lnk-real-1', targetType: 'LINK', todayClicks: 2, totalClicks: 14 },
      { linkId: 'soc-real-1', targetType: 'SOCIAL', todayClicks: 1, totalClicks: 6 },
    ]);
    await done;

    const firstNode = facade.nodes()[0];
    expect(firstNode.kind).toBe('LINK');
    if (firstNode.kind === 'LINK') {
      expect(firstNode.clicksCount).toBe(14);
    }
    expect(facade.clicksByTargetId()['lnk-real-1']).toBe(14);
    expect(facade.clicksByTargetId()['soc-real-1']).toBe(6);
    expect(facade.standardLinkClicks()).toBe(14);
    expect(facade.socialLinkClicks()).toBe(6);
    expect(facade.topTargetId()).toBe('lnk-real-1');
    controller.verify();
  });
});
