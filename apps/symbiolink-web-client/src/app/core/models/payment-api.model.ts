export type PaidPlanCode = 'PRO' | 'ULTRA';

export type BillingPeriod = 'MONTHLY';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'REFUNDED';

export type MockOutcomeType = 'SUCCEEDED' | 'FAILED' | 'CANCELED';

export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER' | 'SIMULATED';

export type BlockedCardStatus = 'BLOCKED' | 'UNBLOCKED';

export interface SimulatedTestCardPreset {
  readonly id: 'approved' | 'declined';
  readonly label: string;
  readonly outcomeHint: string;
  readonly holderName: string;
  readonly number: string;
  readonly formattedNumber: string;
  readonly expiry: string;
  readonly cvv: string;
  readonly brand: CardBrand;
}

export const SIMULATED_TEST_CARDS: readonly SimulatedTestCardPreset[] = [
  {
    id: 'approved',
    label: 'Tarjeta de prueba aprobada',
    outcomeHint: 'Aprueba el pago simulado y activa el plan.',
    holderName: 'Demo SymbioLink',
    number: '4242424242424242',
    formattedNumber: '4242 4242 4242 4242',
    expiry: '12/28',
    cvv: '424',
    brand: 'VISA',
  },
  {
    id: 'declined',
    label: 'Tarjeta de prueba rechazada',
    outcomeHint: 'Falla el cobro, registra el error y bloquea la tarjeta en toda la plataforma.',
    holderName: 'Demo Rechazada',
    number: '4000000000000002',
    formattedNumber: '4000 0000 0000 0002',
    expiry: '12/28',
    cvv: '002',
    brand: 'VISA',
  },
];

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
  readonly cardHolderName?: string;
  readonly cardNumber?: string;
  readonly expiryMonth?: string;
  readonly expiryYear?: string;
  readonly cvv?: string;
}

export interface BlockedCardDto {
  readonly id: string;
  readonly cardLast4: string;
  readonly cardBrand: CardBrand;
  readonly status: BlockedCardStatus;
  readonly reasonCode: string;
  readonly reasonMessage: string;
  readonly failedAttempts: number;
  readonly blockedAt: string;
  readonly unblockedAt: string | null;
  readonly unblockedByAdminId: string | null;
  readonly unblockReason: string | null;
  readonly updatedAt: string;
}

export interface PaymentErrorLogDto {
  readonly id: string;
  readonly paymentId: string | null;
  readonly accountId: string;
  readonly cardLast4: string;
  readonly cardBrand: CardBrand;
  readonly errorCode: string;
  readonly errorMessage: string;
  readonly createdAt: string;
}

export interface PagedPaymentResponse<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

export interface AdminBlockedCardsQuery {
  readonly status?: BlockedCardStatus;
  readonly last4?: string;
  readonly page?: number;
  readonly size?: number;
}

export interface AdminPaymentErrorLogsQuery {
  readonly last4?: string;
  readonly errorCode?: string;
  readonly page?: number;
  readonly size?: number;
}

const CENTS_PER_UNIT = 100;
const CARD_DIGIT_GROUP = 4;

export function formatMinorAmount(amountMinor: number, currency: string): string {
  const major = (amountMinor / CENTS_PER_UNIT).toFixed(2);
  return `$${major} ${currency}`;
}

export function normalizeCardDigits(raw: string): string {
  return raw.replaceAll(/\D/g, '').slice(0, 19);
}

export function formatCardNumberDisplay(raw: string): string {
  const digits = normalizeCardDigits(raw);
  const groups: string[] = [];
  for (let i = 0; i < digits.length; i += CARD_DIGIT_GROUP) {
    groups.push(digits.slice(i, i + CARD_DIGIT_GROUP));
  }
  return groups.join(' ');
}

export function detectSimulatedCardBrand(raw: string): CardBrand {
  const digits = normalizeCardDigits(raw);
  if (digits.startsWith('4')) {
    return 'VISA';
  }
  const p2 = Number(digits.slice(0, 2));
  const p4 = Number(digits.slice(0, 4));
  if ((p2 >= 51 && p2 <= 55) || (p4 >= 2221 && p4 <= 2720)) {
    return 'MASTERCARD';
  }
  if (digits.startsWith('34') || digits.startsWith('37')) {
    return 'AMEX';
  }
  if (digits.startsWith('6011') || digits.startsWith('65')) {
    return 'DISCOVER';
  }
  return 'SIMULATED';
}
