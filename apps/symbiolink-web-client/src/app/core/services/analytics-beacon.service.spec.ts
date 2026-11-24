import { PLATFORM_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { AnalyticsBeaconService, type VisitBeaconPayload } from './analytics-beacon.service';

const BASE_URL = '/api/v1';
const PAYLOAD: VisitBeaconPayload = {
  profileId: 'prf-valeria-01',
  username: 'valeria.arch',
  referrer: 'https://linkedin.com',
};

describe('AnalyticsBeaconService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('Given a server platform (SSR), When sendVisitBeacon is called, Then it skips emission and returns false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    const service = TestBed.inject(AnalyticsBeaconService);
    const httpMock = TestBed.inject(HttpTestingController);

    const emitted = service.sendVisitBeacon(PAYLOAD);

    expect(emitted).toBe(false);
    httpMock.expectNone(`${BASE_URL}/analytics/visits`);
  });

  it('Given a browser with navigator.sendBeacon, When sendVisitBeacon is called, Then it dispatches a JSON Blob via sendBeacon', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });
    const sendBeaconSpy = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeaconSpy,
      configurable: true,
      writable: true,
    });

    const service = TestBed.inject(AnalyticsBeaconService);
    const emitted = service.sendVisitBeacon(PAYLOAD);

    expect(emitted).toBe(true);
    expect(sendBeaconSpy).toHaveBeenCalledTimes(1);
    expect(sendBeaconSpy.mock.calls[0][0]).toBe(`${BASE_URL}/analytics/visits`);
    expect(sendBeaconSpy.mock.calls[0][1]).toBeInstanceOf(Blob);
  });

  it('Given sendBeacon returns false or is unavailable, When sendVisitBeacon is called, Then it falls back to non-blocking HttpClient POST', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });
    Object.defineProperty(navigator, 'sendBeacon', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
      writable: true,
    });

    const service = TestBed.inject(AnalyticsBeaconService);
    const httpMock = TestBed.inject(HttpTestingController);

    const emitted = service.sendVisitBeacon(PAYLOAD);

    expect(emitted).toBe(true);
    const req = httpMock.expectOne(`${BASE_URL}/analytics/visits`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(PAYLOAD);
    req.flush(null, { status: 202, statusText: 'Accepted' });
    httpMock.verify();
  });
});
