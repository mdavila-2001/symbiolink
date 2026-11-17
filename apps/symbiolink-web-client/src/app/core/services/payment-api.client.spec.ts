import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { formatMinorAmount } from '../models/payment-api.model';
import { PaymentApiClient } from './payment-api.client';

const BASE_URL = '/api/v1';
const PAYMENT_ID = 'pay-pro-01';

describe('PaymentApiClient', () => {
  let client: PaymentApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    client = TestBed.inject(PaymentApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given createCheckoutSession, When invoked, Then it posts to /payments/checkout-sessions', async () => {
    const promise = firstValueFrom(
      client.createCheckoutSession({
        planCode: 'PRO',
        billingPeriod: 'MONTHLY',
        idempotencyKey: 'idem-1',
      }),
    );

    const req = httpMock.expectOne(`${BASE_URL}/payments/checkout-sessions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      idempotencyKey: 'idem-1',
    });
    req.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'PENDING',
      checkoutUrl: 'http://localhost:4200/dashboard/payments/mock-checkout?payment_id=pay-pro-01',
      providerSessionId: 'mock_sess_1',
    });

    const res = await promise;
    expect(res.paymentId).toBe(PAYMENT_ID);
  });

  it('Given getPayment, When invoked, Then it gets /payments/:paymentId', async () => {
    const promise = firstValueFrom(client.getPayment(PAYMENT_ID));

    const req = httpMock.expectOne(`${BASE_URL}/payments/${PAYMENT_ID}`);
    expect(req.request.method).toBe('GET');
    req.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });

    const res = await promise;
    expect(res.status).toBe('SUCCEEDED');
    expect(formatMinorAmount(res.amountMinor, res.currency)).toBe('$9.99 USD');
  });

  it('Given simulateMockOutcome, When invoked, Then it posts outcome to /payments/:paymentId/mock-outcome', async () => {
    const promise = firstValueFrom(
      client.simulateMockOutcome(PAYMENT_ID, { outcome: 'SUCCEEDED' }),
    );

    const req = httpMock.expectOne(`${BASE_URL}/payments/${PAYMENT_ID}/mock-outcome`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ outcome: 'SUCCEEDED' });
    req.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });

    const res = await promise;
    expect(res.status).toBe('SUCCEEDED');
  });

  it('Given getLatestSucceededPayment, When invoked, Then it gets /payments/latest?status=SUCCEEDED', async () => {
    const promise = firstValueFrom(client.getLatestSucceededPayment());

    const req = httpMock.expectOne(`${BASE_URL}/payments/latest?status=SUCCEEDED`);
    expect(req.request.method).toBe('GET');
    req.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });

    const res = await promise;
    expect(res.paymentId).toBe(PAYMENT_ID);
  });

  it('Given refund, When invoked, Then it posts null body to /payments/:paymentId/refund', async () => {
    const promise = firstValueFrom(client.refund(PAYMENT_ID));

    const req = httpMock.expectOne(`${BASE_URL}/payments/${PAYMENT_ID}/refund`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      refundedAmountMinor: 999,
      currency: 'USD',
      status: 'REFUNDED',
      paidAt: '2026-11-15T20:00:00Z',
      createdAt: '2026-11-15T19:59:00Z',
    });

    const res = await promise;
    expect(res.status).toBe('REFUNDED');
    expect(res.refundedAmountMinor).toBe(999);
  });
});
