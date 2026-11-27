import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import type { AccountPlanDto } from '../models/plan.model';
import { PlanApiClient } from './plan-api.client';

const BASE_URL = '/api/v1';

const MOCK_PLAN: AccountPlanDto = {
  subscriptionId: 'sub-01',
  accountId: 'acc-01',
  tier: 'BASICO',
  name: 'Plan Básico',
  status: 'ACTIVE',
  price: 0,
  currency: 'USD',
  currentPeriodStart: '2026-11-15T10:00:00Z',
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

describe('PlanApiClient', () => {
  let client: PlanApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(PlanApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given getMyPlan, When invoked, Then it performs GET /plans/me', async () => {
    const promise = firstValueFrom(client.getMyPlan());

    const req = httpMock.expectOne(`${BASE_URL}/plans/me`);
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_PLAN);

    const res = await promise;
    expect(res).toEqual(MOCK_PLAN);
  });

  it('Given downgrade, When invoked, Then it performs POST /plans/downgrade with null body', async () => {
    const promise = firstValueFrom(client.downgrade());

    const req = httpMock.expectOne(`${BASE_URL}/plans/downgrade`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(MOCK_PLAN);

    const res = await promise;
    expect(res.tier).toBe('BASICO');
  });

  it('Given cancel, When invoked, Then it performs POST /plans/cancel with null body', async () => {
    const promise = firstValueFrom(client.cancel());

    const req = httpMock.expectOne(`${BASE_URL}/plans/cancel`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({ ...MOCK_PLAN, tier: 'PRO', cancelAtPeriodEnd: true, currentPeriodEnd: '2026-12-15T00:00:00Z' });

    const res = await promise;
    expect(res.cancelAtPeriodEnd).toBe(true);
  });

  it('Given ADR-016 §8 retirement of direct upgrade, When PlanApiClient is inspected, Then upgrade method does not exist', () => {
    expect('upgrade' in client).toBe(false);
  });

  it('Given updateTierLimits, When invoked, Then it performs PATCH /admin/plans/:tier/limits', async () => {
    const promise = firstValueFrom(
      client.updateTierLimits('BASICO', { maxProfiles: 2, maxActiveLinks: 8, maxCustomTemplates: 1 }),
    );

    const req = httpMock.expectOne(`${BASE_URL}/admin/plans/BASICO/limits`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ maxProfiles: 2, maxActiveLinks: 8, maxCustomTemplates: 1 });
    req.flush({
      tier: 'BASICO',
      name: 'Plan Básico',
      maxProfiles: 2,
      maxActiveLinks: 8,
      maxCustomTemplates: 1,
      updatedAccounts: 3,
      outboxEventsQueued: 3,
    });

    const res = await promise;
    expect(res.updatedAccounts).toBe(3);
    expect(res.maxCustomTemplates).toBe(1);
  });

  it('Given ms-plan catalog envelope with ULTRA tier, When listPlanCatalog runs, Then PlanCatalogItemDto array is normalized', async () => {
    const promise = firstValueFrom(client.listPlanCatalog());

    const req = httpMock.expectOne(`${BASE_URL}/plans`);
    expect(req.request.method).toBe('GET');
    req.flush({
      items: [
        {
          tier: 'ULTRA',
          name: 'Plan Ultra',
          priceMonthlyUsd: 29.99,
          currency: 'USD',
          entitlements: {
            maxProfiles: 20,
            maxActiveLinks: -1,
            maxCustomTemplates: 5,
            premiumTemplates: true,
            removeBranding: true,
            scheduledLinks: true,
            advancedAnalytics: true,
          },
        },
      ],
    });

    const res = await promise;
    expect(res).toHaveLength(1);
    expect(res[0].code).toBe('ULTRA');
    expect(res[0].price).toBe(29.99);
    expect(res[0].entitlements.maxCustomTemplates).toBe(5);
  });

  it('Given account ids, When listAccountPlans, Then it GETs the batch endpoint with comma-separated ids and unwraps items', async () => {
    const pending = firstValueFrom(client.listAccountPlans(['acc-1', 'acc-2']));

    const req = httpMock.expectOne(
      (request) =>
        request.url === `${BASE_URL}/admin/plans/accounts` && request.params.get('ids') === 'acc-1,acc-2',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [{ accountId: 'acc-1', tier: 'PRO', status: 'ACTIVE' }] });

    expect(await pending).toEqual([{ accountId: 'acc-1', tier: 'PRO', status: 'ACTIVE' }]);
  });
});
