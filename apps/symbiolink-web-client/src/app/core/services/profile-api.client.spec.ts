import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { ProfileApiClient } from './profile-api.client';

const BASE_URL = '/api/v1';
const PROFILE_ID = 'prf-pro-01';

describe('ProfileApiClient', () => {
  let client: ProfileApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(ProfileApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given selectTemplate, When invoked, Then it patches /profiles/:id/template', async () => {
    const promise = firstValueFrom(client.selectTemplate(PROFILE_ID, 'creator'));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/template`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ themeId: 'creator' });
    req.flush({
      id: PROFILE_ID,
      username: 'ana_dev',
      displayName: 'Ana Dev',
      status: 'ACTIVE',
      themeId: 'creator',
    });

    const res = await promise;
    expect(res.themeId).toBe('creator');
  });

  it('Given updateBranding, When invoked, Then it patches /profiles/:id/branding', async () => {
    const promise = firstValueFrom(client.updateBranding(PROFILE_ID, true));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/branding`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ hideBranding: true });
    req.flush({
      id: PROFILE_ID,
      username: 'ana_dev',
      displayName: 'Ana Dev',
      status: 'ACTIVE',
      hideBranding: true,
    });

    const res = await promise;
    expect(res.hideBranding).toBe(true);
  });
});
