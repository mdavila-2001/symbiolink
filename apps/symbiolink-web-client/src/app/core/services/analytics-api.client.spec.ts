import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import type { AnalyticsDashboardDto } from '../models/analytics-api.model';
import { AnalyticsApiClient } from './analytics-api.client';

const BASE_URL = '/api/v1';

const MOCK_DASHBOARD: AnalyticsDashboardDto = {
  profileId: 'prf-1',
  todayVisits: 4,
  totalVisits: 42,
  todayClicks: 2,
  totalClicks: 19,
  links: [{ linkId: 'lnk-1', todayClicks: 2, totalClicks: 19 }],
  period: { from: '2026-11-11', to: '2026-11-17', totalVisits: 42, totalClicks: 19 },
  dailySeries: [{ date: '2026-11-17', visits: 4, clicks: 2 }],
  topLinks: [{ linkId: 'lnk-1', clicks: 19 }],
};

describe('AnalyticsApiClient', () => {
  let client: AnalyticsApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(AnalyticsApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('Given profileId and UTC dates, When getDashboard runs, Then it requests GET /analytics/profiles/:id/dashboard with query params', async () => {
    const promise = firstValueFrom(
      client.getDashboard('prf-1', { from: '2026-11-11', to: '2026-11-17' }),
    );

    const req = httpMock.expectOne(
      `${BASE_URL}/analytics/profiles/prf-1/dashboard?from=2026-11-11&to=2026-11-17`,
    );
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_DASHBOARD);

    const res = await promise;
    expect(res.totalVisits).toBe(42);
    expect(res.topLinks).toHaveLength(1);
  });
});
