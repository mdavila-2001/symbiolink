import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { toBioLinkNode, type LinkApiResponse } from '../models/links-api.model';
import { LinksApiClient } from './links-api.client';

const BASE_URL = '/api/v1';
const PROFILE_ID = 'prf-valeria-01';
const LINK_ID = 'lnk-alpha-01';

const SAMPLE_DTO: LinkApiResponse = {
  id: LINK_ID,
  title: 'Repositorio Principal',
  subtitle: 'GitHub Enterprise',
  targetUrl: 'https://github.com/symbiolink',
  position: 1,
  isActive: true,
  clicksCount: 42,
};

describe('LinksApiClient', () => {
  let client: LinksApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(LinksApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given a listLinks request, When invoked, Then it gets /profiles/:id/links', async () => {
    const promise = firstValueFrom(client.listLinks(PROFILE_ID));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links`);
    expect(req.request.method).toBe('GET');
    req.flush([SAMPLE_DTO]);

    const res = await promise;
    expect(res).toEqual([SAMPLE_DTO]);
  });

  it('Given a createLink request, When invoked, Then it posts to /profiles/:id/links', async () => {
    const promise = firstValueFrom(
      client.createLink(PROFILE_ID, {
        title: SAMPLE_DTO.title,
        targetUrl: SAMPLE_DTO.targetUrl,
      }),
    );

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      title: SAMPLE_DTO.title,
      targetUrl: SAMPLE_DTO.targetUrl,
    });
    req.flush(SAMPLE_DTO);

    const res = await promise;
    expect(res).toEqual(SAMPLE_DTO);
  });

  it('Given an updateLink request, When invoked, Then it patches /profiles/:id/links/:linkId', async () => {
    const promise = firstValueFrom(
      client.updateLink(PROFILE_ID, LINK_ID, { title: 'Nuevo Título' }),
    );

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links/${LINK_ID}`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ title: 'Nuevo Título' });
    req.flush({ ...SAMPLE_DTO, title: 'Nuevo Título' });

    const res = await promise;
    expect(res.title).toBe('Nuevo Título');
  });

  it('Given activateLink and deactivateLink, When invoked, Then they post to activate and deactivate endpoints', async () => {
    const actPromise = firstValueFrom(client.activateLink(PROFILE_ID, LINK_ID));
    const actReq = httpMock.expectOne(
      `${BASE_URL}/profiles/${PROFILE_ID}/links/${LINK_ID}/activate`,
    );
    expect(actReq.request.method).toBe('POST');
    actReq.flush(null);
    await actPromise;

    const deactPromise = firstValueFrom(client.deactivateLink(PROFILE_ID, LINK_ID));
    const deactReq = httpMock.expectOne(
      `${BASE_URL}/profiles/${PROFILE_ID}/links/${LINK_ID}/deactivate`,
    );
    expect(deactReq.request.method).toBe('POST');
    deactReq.flush(null);
    await deactPromise;
  });

  it('Given reorderLinks, When invoked, Then it puts linkIds to /profiles/:id/links/reorder', async () => {
    const linkIds = ['lnk-2', 'lnk-1'];
    const promise = firstValueFrom(client.reorderLinks(PROFILE_ID, { linkIds }));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links/reorder`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ linkIds });
    req.flush(null);

    await promise;
  });

  it('Given deleteLink, When invoked, Then it sends DELETE to /profiles/:id/links/:linkId', async () => {
    const promise = firstValueFrom(client.deleteLink(PROFILE_ID, LINK_ID));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links/${LINK_ID}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    await promise;
  });

  it('Given scheduleLink, When invoked, Then it patches /profiles/:id/links/:linkId/schedule', async () => {
    const schedule = {
      scheduleStart: '2026-11-20T10:00:00Z',
      scheduleEnd: '2026-11-25T10:00:00Z',
    };
    const promise = firstValueFrom(client.scheduleLink(PROFILE_ID, LINK_ID, schedule));

    const req = httpMock.expectOne(`${BASE_URL}/profiles/${PROFILE_ID}/links/${LINK_ID}/schedule`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(schedule);
    req.flush({ ...SAMPLE_DTO, ...schedule });

    const res = await promise;
    expect(res.scheduleStart).toBe(schedule.scheduleStart);
  });

  it('Given a LinkApiResponse DTO, When mapped with toBioLinkNode, Then it produces a StandardLinkNode', () => {
    const node = toBioLinkNode({ ...SAMPLE_DTO, subtitle: null, clicksCount: undefined });
    expect(node.id).toBe(LINK_ID);
    expect(node.kind).toBe('LINK');
    expect(node.redirectSlug).toBe(`/api/v1/go/${LINK_ID}`);
    expect(node.clicksCount).toBe(0);
    expect(node.subtitle.length).toBeGreaterThan(0);
  });
});
