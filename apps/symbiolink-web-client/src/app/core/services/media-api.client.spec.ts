import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { MediaApiClient } from './media-api.client';

const BASE_URL = '/api/v1';

describe('MediaApiClient', () => {
  let client: MediaApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(MediaApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('Given a File and profileId, When uploadImage runs, Then it sends multipart POST /media/upload with file, category, profileId', async () => {
    const file = new File(['webp-bytes'], 'avatar.png', { type: 'image/png' });
    const promise = firstValueFrom(client.uploadImage('prf-1', file, 'avatar'));

    const req = httpMock.expectOne(`${BASE_URL}/media/upload`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    const body = req.request.body as FormData;
    expect(body.get('profileId')).toBe('prf-1');
    expect(body.get('category')).toBe('avatar');
    expect(body.get('file')).toBeTruthy();

    req.flush({
      assetId: 'asset-1',
      profileId: 'prf-1',
      path: '/media/prf-1/avatar.webp',
      url: 'https://cdn.symbiolink.local/avatar.webp',
      urlExpiresInSeconds: 900,
      publicUrl: '/api/v1/media/files/prf-1/avatar.webp',
      mimeType: 'image/webp',
      sizeBytes: 2048,
      deduplicated: false,
    });

    const result = await promise;
    expect(result.mimeType).toBe('image/webp');
    expect(result.deduplicated).toBe(false);
  });
});
