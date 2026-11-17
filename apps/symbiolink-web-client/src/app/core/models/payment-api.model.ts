export type PaidPlanCode = 'PRO' | 'ENTERPRISE';

export type BillingPeriod = 'MONTHLY';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'REFUNDED';

export type MockOutcomeType = 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export interface CreateCheckoutSessionRequest {
  readonly planCode: PaidPlanCode;
  readonly billingPeriod: BillingPeriod;
  readonly idempotencyKey: string;
}

export interface PaymentCheckoutResponse {
  readonly paymentId: string;
  readonly planCode: PaidPlanCode;
  readonly billingPeriod: BillingPeriod;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly checkoutUrl: string;
  readonly providerSessionId: string;
}

export interface PaymentStatusResponse {
  readonly paymentId: string;
  readonly planCode: PaidPlanCode;
  readonly billingPeriod: BillingPeriod;
  readonly amountMinor: number;
  readonly refundedAmountMinor?: number | null;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly paidAt: string | null;
  readonly createdAt: string;
}

export interface MockPaymentOutcomeRequest {
  readonly outcome: MockOutcomeType;
  readonly failureReason?: string;
}

const CENTS_PER_UNIT = 100;

export function formatMinorAmount(amountMinor: number, currency: string): string {
  const major = (amountMinor / CENTS_PER_UNIT).toFixed(2);
  return `$${major} ${currency}`;
}
