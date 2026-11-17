import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import type { AdminAccountsPageDto } from '../models/account-admin-api.model';
import { AccountAdminApiClient } from './account-admin-api.client';

const API_BASE = '/api/v1';

const MOCK_PAGE: AdminAccountsPageDto = {
  items: [
    {
      accountId: 'acc-01',
      maskedEmail: 'va***@symbiolink.io',
      role: 'ROLE_USER',
      status: 'ACTIVE',
      createdAt: '2026-11-10T12:00:00Z',
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
};

describe('AccountAdminApiClient', () => {
  let client: AccountAdminApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API_BASE },
      ],
    });
    client = TestBed.inject(AccountAdminApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given default query, When listAccounts runs, Then it performs GET /admin/users', async () => {
    const promise = firstValueFrom(client.listAccounts());

    const req = httpMock.expectOne(`${API_BASE}/admin/users`);
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_PAGE);

    const result = await promise;
    expect(result).toEqual(MOCK_PAGE);
  });

  it('Given page and size, When listAccounts runs, Then query params are sent', async () => {
    const promise = firstValueFrom(client.listAccounts({ page: 2, size: 10 }));

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/admin/users` &&
        r.params.get('page') === '2' &&
        r.params.get('size') === '10',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ ...MOCK_PAGE, page: 2, size: 10 });

    const result = await promise;
    expect(result.page).toBe(2);
  });

  it('Given an account id, When suspendAccount runs, Then it performs PATCH /admin/users/:id/suspend', async () => {
    const promise = firstValueFrom(client.suspendAccount('acc-01'));

    const req = httpMock.expectOne(`${API_BASE}/admin/users/acc-01/suspend`);
    expect(req.request.method).toBe('PATCH');
    req.flush({ accountId: 'acc-01', status: 'SUSPENDED' });

    const result = await promise;
    expect(result).toEqual({ accountId: 'acc-01', status: 'SUSPENDED' });
  });

  it('Given an account id, When reactivateAccount runs, Then it performs PATCH /admin/users/:id/reactivate', async () => {
    const promise = firstValueFrom(client.reactivateAccount('acc-01'));

    const req = httpMock.expectOne(`${API_BASE}/admin/users/acc-01/reactivate`);
    expect(req.request.method).toBe('PATCH');
    req.flush({ accountId: 'acc-01', status: 'ACTIVE' });

    const result = await promise;
    expect(result).toEqual({ accountId: 'acc-01', status: 'ACTIVE' });
  });
});
