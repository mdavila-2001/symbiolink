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

  it('Given updateDetails and updateAvatar, When invoked, Then PATCH /details and /avatar run', async () => {
    const detailsPromise = firstValueFrom(
      client.updateDetails(PROFILE_ID, { displayName: 'Ana Updated', bio: 'Bio' }),
    );
    const detailsReq = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/details`);
    expect(detailsReq.request.method).toBe('PATCH');
    expect(detailsReq.request.body).toEqual({ displayName: 'Ana Updated', bio: 'Bio' });
    detailsReq.flush({ id: PROFILE_ID, username: 'ana_dev', displayName: 'Ana Updated', status: 'ACTIVE' });
    expect((await detailsPromise).displayName).toBe('Ana Updated');

    const avatarPromise = firstValueFrom(
      client.updateAvatar(PROFILE_ID, { avatarUrl: 'https://cdn.symbiolink.local/a.webp' }),
    );
    const avatarReq = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/avatar`);
    expect(avatarReq.request.method).toBe('PATCH');
    expect(avatarReq.request.body).toEqual({ avatarUrl: 'https://cdn.symbiolink.local/a.webp' });
    avatarReq.flush({ id: PROFILE_ID, username: 'ana_dev', displayName: 'Ana Updated', status: 'ACTIVE', avatarUrl: 'https://cdn.symbiolink.local/a.webp' });
    expect((await avatarPromise).avatarUrl).toBe('https://cdn.symbiolink.local/a.webp');
  });

  it('Given getSocialLinks and replaceSocialLinks, When invoked, Then GET and PUT /social-links run', async () => {
    const getPromise = firstValueFrom(client.getSocialLinks(PROFILE_ID));
    const getReq = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/social-links`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      profileId: PROFILE_ID,
      socialLinks: [{ platform: 'github', url: 'https://github.com/ana' }],
    });
    expect((await getPromise).socialLinks).toHaveLength(1);

    const putPromise = firstValueFrom(
      client.replaceSocialLinks(PROFILE_ID, [{ platform: 'x', url: 'https://x.com/ana' }]),
    );
    const putReq = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/social-links`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      socialLinks: [{ platform: 'x', url: 'https://x.com/ana' }],
    });
    putReq.flush({
      profileId: PROFILE_ID,
      socialLinks: [{ platform: 'x', url: 'https://x.com/ana' }],
    });
    expect((await putPromise).socialLinks[0].platform).toBe('x');
  });

  it('Given assignCustomTemplate, When invoked, Then it patches /profiles/:id/custom-template', async () => {
    const promise = firstValueFrom(client.assignCustomTemplate(PROFILE_ID, 'ct-1'));
    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/custom-template`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ customTemplateId: 'ct-1' });
    req.flush({
      id: PROFILE_ID,
      username: 'ana_dev',
      displayName: 'Ana Dev',
      status: 'ACTIVE',
      themeId: 'minimal',
      customTemplateId: 'ct-1',
    });
    expect((await promise).customTemplateId).toBe('ct-1');
  });
});
