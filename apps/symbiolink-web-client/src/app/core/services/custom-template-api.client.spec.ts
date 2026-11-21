import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeEngineService } from './theme-engine.service';
import { CustomTemplateApiClient } from './custom-template-api.client';

describe('CustomTemplateApiClient', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return {
      client: TestBed.inject(CustomTemplateApiClient),
      themeEngine: TestBed.inject(ThemeEngineService),
      httpMock: TestBed.inject(HttpTestingController),
    };
  }

  it('Given authenticated creator, When CRUD methods run, Then /profiles/custom-templates endpoints match backend contract', () => {
    const { client, themeEngine, httpMock } = setup();
    const baseTokens = themeEngine.findById('minimal').tokens;

    client.listOwned().subscribe();
    const listReq = httpMock.expectOne('/api/v1/profiles/custom-templates');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    client.create({ name: 'Mi tema Pro', baseTemplateId: 'minimal', tokens: baseTokens }).subscribe();
    const createReq = httpMock.expectOne('/api/v1/profiles/custom-templates');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.baseTemplateId).toBe('minimal');
    createReq.flush({ id: 'ct-1', accountId: 'acc-1', name: 'Mi tema Pro', baseTemplateId: 'minimal', tokens: baseTokens, active: true, createdAt: '', updatedAt: '' });

    client.update('ct-1', { name: 'Mi tema Pro v2', baseTemplateId: 'dark', tokens: baseTokens }).subscribe();
    const updateReq = httpMock.expectOne('/api/v1/profiles/custom-templates/ct-1');
    expect(updateReq.request.method).toBe('PATCH');
    updateReq.flush({ id: 'ct-1', accountId: 'acc-1', name: 'Mi tema Pro v2', baseTemplateId: 'dark', tokens: baseTokens, active: true, createdAt: '', updatedAt: '' });

    client.delete('ct-1').subscribe();
    const deleteReq = httpMock.expectOne('/api/v1/profiles/custom-templates/ct-1');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
  });
});
