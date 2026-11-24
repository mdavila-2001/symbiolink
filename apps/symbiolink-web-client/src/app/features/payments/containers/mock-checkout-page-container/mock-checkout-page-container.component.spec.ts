import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MockCheckoutPageContainerComponent } from './mock-checkout-page-container.component';

const PAYMENT_ID = 'pay-123';

function setup(queryParams: Record<string, string>) {
  TestBed.configureTestingModule({
    imports: [MockCheckoutPageContainerComponent],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
      },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(MockCheckoutPageContainerComponent);
  const controller = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, controller, navigate };
}

describe('MockCheckoutPageContainerComponent', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('Given query params with payment_id, When Pagar is pressed, Then mock-outcome SUCCEEDED posts and redirects to /dashboard', async () => {
    const { fixture, controller, navigate } = setup({
      payment_id: PAYMENT_ID,
      plan: 'PRO',
      amount: '999',
      currency: 'USD',
    });

    controller.expectOne(`/api/v1/payments/${PAYMENT_ID}`).flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'PENDING',
      paidAt: null,
      createdAt: '2026-11-15T20:00:00Z',
    });
    fixture.detectChanges();

    const payBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((btn) => btn.textContent?.includes('Pagar'));
    payBtn?.click();

    const postReq = controller.expectOne(`/api/v1/payments/${PAYMENT_ID}/mock-outcome`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ outcome: 'SUCCEEDED' });
    postReq.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'SUCCEEDED',
      paidAt: '2026-11-15T20:01:00Z',
      createdAt: '2026-11-15T20:00:00Z',
    });

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/dashboard?payment_id=pay-123&outcome=SUCCEEDED'),
    );
  });

  it('Given query params with payment_id, When Fallar pago is pressed, Then mock-outcome FAILED posts', async () => {
    const { fixture, controller, navigate } = setup({ payment_id: PAYMENT_ID });
    controller.expectOne(`/api/v1/payments/${PAYMENT_ID}`).flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'PENDING',
      paidAt: null,
      createdAt: '2026-11-15T20:00:00Z',
    });
    fixture.detectChanges();

    const failBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((btn) => btn.textContent?.includes('Fallar pago'));
    failBtn?.click();

    const postReq = controller.expectOne(`/api/v1/payments/${PAYMENT_ID}/mock-outcome`);
    expect(postReq.request.body).toEqual({ outcome: 'FAILED', failureReason: 'mock_declined' });
    postReq.flush({
      paymentId: PAYMENT_ID,
      planCode: 'PRO',
      billingPeriod: 'MONTHLY',
      amountMinor: 999,
      currency: 'USD',
      status: 'FAILED',
      paidAt: null,
      createdAt: '2026-11-15T20:00:00Z',
    });

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/dashboard?payment_id=pay-123&outcome=FAILED'),
    );
  });

  it('Given missing payment_id, When rendered, Then an error banner and simulation notice show and outcome buttons are disabled', () => {
    const { fixture, controller } = setup({});
    controller.expectNone('/api/v1/payments/');

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-problem-details-banner')).toBeTruthy();
    expect(root.textContent).toContain('Modo simulacro activo');
    const disabledButtons = Array.from(root.querySelectorAll('button')).filter(
      (btn) => btn.disabled,
    );
    expect(disabledButtons).toHaveLength(3);
  });

  it('Given test card preset clicked, When Pagar is pressed and card is blocked (422), Then ERR_PAYMENT_CARD_BLOCKED banner renders', async () => {
    const { fixture, controller } = setup({ payment_id: PAYMENT_ID });
    controller.expectOne(`/api/v1/payments/${PAYMENT_ID}`).flush({
      paymentId: PAYMENT_ID,
      planCode: 'ULTRA',
      billingPeriod: 'MONTHLY',
      amountMinor: 2999,
      currency: 'USD',
      status: 'PENDING',
      paidAt: null,
      createdAt: '2026-11-20T18:00:00Z',
    });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const declinedPresetBtn = Array.from(root.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Usar rechazada'),
    );
    declinedPresetBtn?.click();
    fixture.detectChanges();

    const payBtn = Array.from(root.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Pagar'),
    );
    payBtn?.click();

    const req = controller.expectOne(`/api/v1/payments/${PAYMENT_ID}/mock-outcome`);
    expect(req.request.body).toEqual({
      outcome: 'SUCCEEDED',
      cardHolderName: 'Demo Rechazada',
      cardNumber: '4000000000000002',
      expiryMonth: '12',
      expiryYear: '28',
      cvv: '002',
    });
    req.flush(
      {
        type: 'https://errors.symbiolink.io/v1/payment-card-blocked',
        title: 'Payment Card Blocked',
        status: 422,
        detail: 'La tarjeta terminada en 0002 está bloqueada por un intento fallido previo.',
        instance: `/api/v1/payments/${PAYMENT_ID}/mock-outcome`,
        code: 'ERR_PAYMENT_CARD_BLOCKED',
        timestamp: '2026-11-20T18:01:00Z',
        traceId: 'tr-1',
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('ERR_PAYMENT_CARD_BLOCKED');
    });
  });
});
