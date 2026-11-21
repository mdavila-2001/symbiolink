import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { LinkSourceApiClient } from './link-source-api.client';

describe('LinkSourceApiClient', () => {
  let client: LinkSourceApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    client = TestBed.inject(LinkSourceApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given query and category, When searchLinkSources runs, Then GET /link-sources sends query params', async () => {
    const promise = firstValueFrom(client.searchLinkSources('porta', 'PORTFOLIO'));
    const req = httpMock.expectOne('/api/v1/link-sources?q=porta&category=PORTFOLIO');
    expect(req.request.method).toBe('GET');
    req.flush([]);
    await promise;
  });

  it('Given admin CRUD calls, When invoked, Then endpoints under /admin/link-sources are called', async () => {
    const listPromise = firstValueFrom(client.listAdminLinkSources());
    httpMock.expectOne('/api/v1/admin/link-sources').flush([]);
    await listPromise;

    const createPromise = firstValueFrom(
      client.createLinkSource({
        code: 'substack',
        name: 'Substack',
        category: 'OTHER',
        iconKey: 'globe',
        baseUrl: 'https://',
        urlPlaceholder: 'https://tu.substack.com',
        sortOrder: 170,
      }),
    );
    const createReq = httpMock.expectOne('/api/v1/admin/link-sources');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'src-1' });
    await createPromise;

    const patchPromise = firstValueFrom(client.updateLinkSource('src-1', { active: false }));
    const patchReq = httpMock.expectOne('/api/v1/admin/link-sources/src-1');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ id: 'src-1', active: false });
    await patchPromise;
  });
});
