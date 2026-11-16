import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  return vi.waitFor(() => controller.expectOne(url));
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

  it.each([
    ['PRO', 'upgrade', PRO_PLAN],
    ['BASICO', 'downgrade', BASIC_PLAN],
  ] as const)('Given a plan change to %s, When requested, Then POST /plans/%s updates the quota', async (target, endpoint, plan) => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);
    facade.viewState.set('QUOTA_LOCKED_403');

    const done = facade.changePlan(target);
    const request = await next(controller, `/api/v1/plans/${endpoint}`);
    expect(request.request.method).toBe('POST');
    request.flush(plan);
    await done;

    expect(facade.quota().planCode).toBe(plan.tier);
    expect(facade.viewState()).toBe('LOADED');
  });

  it('Given an invalid transition, When changing plan, Then the 409 surfaces for the container to record', async () => {
    const { facade, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), CREDENTIALS.email);

    const failure = facade.changePlan('PRO').catch((error: unknown) => error);
    (await next(controller, '/api/v1/plans/upgrade')).flush(problem(409, 'ERR_INVALID_PLAN_TRANSITION_409'), statusOf(409));

    const error = await failure;
    facade.recordProblem(error);
    expect(facade.viewState()).toBe('ERROR');
    expect(facade.lastProblemDetails().code).toBe('ERR_INVALID_PLAN_TRANSITION_409');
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
});
