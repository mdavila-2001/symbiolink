import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  AdminBlockedCardsQuery,
  AdminPaymentErrorLogsQuery,
  BlockedCardDto,
  CreateCheckoutSessionRequest,
  MockPaymentOutcomeRequest,
  PagedPaymentResponse,
  PaymentCheckoutResponse,
  PaymentErrorLogDto,
  PaymentStatusResponse,
} from '../models/payment-api.model';

/** Cliente HTTP sobre los endpoints autenticados de checkout, estado de pago y administración en ms-payment. */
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

  listBlockedCards(
    query: AdminBlockedCardsQuery = {},
  ): Observable<PagedPaymentResponse<BlockedCardDto>> {
    let params = new HttpParams();
    if (query.status !== undefined) {
      params = params.set('status', query.status);
    }
    if (query.last4 !== undefined && query.last4.trim().length > 0) {
      params = params.set('last4', query.last4.trim());
    }
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set('size', String(query.size));
    }
    return this.http.get<PagedPaymentResponse<BlockedCardDto>>(
      `${this.baseUrl}/admin/payments/blocked-cards`,
      { params },
    );
  }

  listPaymentErrorLogs(
    query: AdminPaymentErrorLogsQuery = {},
  ): Observable<PagedPaymentResponse<PaymentErrorLogDto>> {
    let params = new HttpParams();
    if (query.last4 !== undefined && query.last4.trim().length > 0) {
      params = params.set('last4', query.last4.trim());
    }
    if (query.errorCode !== undefined && query.errorCode.trim().length > 0) {
      params = params.set('errorCode', query.errorCode.trim());
    }
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set('size', String(query.size));
    }
    return this.http.get<PagedPaymentResponse<PaymentErrorLogDto>>(
      `${this.baseUrl}/admin/payments/error-logs`,
      { params },
    );
  }

  unblockCard(cardId: string, reason: string): Observable<BlockedCardDto> {
    return this.http.post<BlockedCardDto>(
      `${this.baseUrl}/admin/payments/blocked-cards/${encodeURIComponent(cardId)}/unblock`,
      { reason },
    );
  }
}
