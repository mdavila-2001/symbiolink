import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  CreateCheckoutSessionRequest,
  MockPaymentOutcomeRequest,
  PaymentCheckoutResponse,
  PaymentStatusResponse,
} from '../models/payment-api.model';

/** Cliente HTTP sobre los endpoints autenticados de checkout y estado de pago en ms-payment. */
@Injectable({ providedIn: 'root' })
export class PaymentApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  createCheckoutSession(request: CreateCheckoutSessionRequest): Observable<PaymentCheckoutResponse> {
    return this.http.post<PaymentCheckoutResponse>(
      `${this.baseUrl}/payments/checkout-sessions`,
      request,
    );
  }

  getPayment(paymentId: string): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(
      `${this.baseUrl}/payments/${encodeURIComponent(paymentId)}`,
    );
  }

  getLatestSucceededPayment(): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(`${this.baseUrl}/payments/latest`, {
      params: { status: 'SUCCEEDED' },
    });
  }

  refund(paymentId: string): Observable<PaymentStatusResponse> {
    return this.http.post<PaymentStatusResponse>(
      `${this.baseUrl}/payments/${encodeURIComponent(paymentId)}/refund`,
      null,
    );
  }

  simulateMockOutcome(
    paymentId: string,
    request: MockPaymentOutcomeRequest,
  ): Observable<PaymentStatusResponse> {
    return this.http.post<PaymentStatusResponse>(
      `${this.baseUrl}/payments/${encodeURIComponent(paymentId)}/mock-outcome`,
      request,
    );
  }
}
