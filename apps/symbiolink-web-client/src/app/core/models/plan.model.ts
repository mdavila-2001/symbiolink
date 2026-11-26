import type { AccountQuotaSummary } from './bio-link.model';
import type { PlanCode } from './view-state.model';

export type PlanTier = PlanCode;

/** Fila de `GET /api/v1/admin/plans/accounts?ids=` (ms-plan): plan vigente de una cuenta. */
export interface AccountPlanSummaryDto {
  readonly accountId: string;
  readonly tier: PlanTier;
  readonly status: AccountPlanDto['status'];
}

/** `maxActiveLinks = -1` en ms-plan significa ilimitado. */
export const UNLIMITED_LIMIT_MARKER = -1;
export const UNLIMITED_QUOTA = Number.POSITIVE_INFINITY;

/** Plazo de gracia en días para suscripciones en estado PAST_DUE (decisión PO Sprint 04). */
export const PAST_DUE_GRACE_PERIOD_DAYS = 7;

/** Ventana de reembolso íntegro (100 %) en horas desde `paidAt` (decisión PO Sprint 04). */
export const FULL_REFUND_WINDOW_HOURS = 48;

/** Duración estándar del ciclo mensual de facturación en días para cálculo de prorrateo (T-04.5). */
export const BILLING_CYCLE_DAYS = 30;

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

export type RefundPolicyApplied = 'FULL_100_PERCENT' | 'PRORATED' | 'EXPIRED_WINDOW';

export interface RefundEstimate {
  readonly amountMinor: number;
  readonly refundMinor: number;
  readonly usedDays: number;
  readonly policy: RefundPolicyApplied;
  readonly eligible: boolean;
}

export interface PlanEntitlementsDto {
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
  readonly premiumTemplates: boolean;
  readonly removeBranding: boolean;
  readonly scheduledLinks: boolean;
  readonly advancedAnalytics: boolean;
}

export interface PlanCatalogItemDto {
  readonly code: PlanTier;
  readonly name: string;
  readonly price: number;
  readonly currency: string;
  readonly entitlements: PlanEntitlementsDto;
}

/** Respuesta de `GET /plans/me` y `POST /plans/downgrade` (ms-plan). */
export interface AccountPlanDto {
  readonly subscriptionId: string;
  readonly accountId: string;
  readonly tier: PlanTier;
  readonly name: string;
  readonly status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
  readonly price: number;
  readonly currency: string;
  readonly currentPeriodStart: string;
  readonly currentPeriodEnd: string | null;
  readonly cancelAtPeriodEnd?: boolean;
  readonly pastDueSince?: string | null;
  readonly entitlements: PlanEntitlementsDto;
}

export interface QuotaUsage {
  readonly usedProfiles: number;
  readonly usedActiveLinks: number;
}

function limitOf(value: number): number {
  return value === UNLIMITED_LIMIT_MARKER ? UNLIMITED_QUOTA : value;
}

export function monthlyPriceLabel(plan: AccountPlanDto): string {
  return `$${plan.price.toFixed(2)} / mes`;
}

/** Los usos (perfiles y enlaces) no vienen del plan: los aporta la fachada. */
export function toAccountQuotaSummary(plan: AccountPlanDto, usage: QuotaUsage): AccountQuotaSummary {
  return {
    planCode: plan.tier,
    usedProfiles: usage.usedProfiles,
    maxProfiles: limitOf(plan.entitlements.maxProfiles),
    usedActiveLinks: usage.usedActiveLinks,
    maxActiveLinks: limitOf(plan.entitlements.maxActiveLinks),
    ...(plan.entitlements.maxCustomTemplates !== undefined
      ? { maxCustomTemplates: limitOf(plan.entitlements.maxCustomTemplates) }
      : {}),
    monthlyPriceLabel: monthlyPriceLabel(plan),
  };
}

export function quotaLimitLabel(limit: number): string {
  return Number.isFinite(limit) ? String(limit) : '∞';
}

const ISO_DATE_PREFIX_LENGTH = 10;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

export function formatIsoDateOnly(isoDate?: string | null): string | undefined {
  if (!isoDate) {
    return undefined;
  }
  const trimmed = isoDate.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return ISO_TIMESTAMP_PATTERN.test(trimmed)
    ? trimmed.slice(0, ISO_DATE_PREFIX_LENGTH)
    : trimmed;
}

function parseValidTimestamp(isoDate?: string | null): number | undefined {
  if (!isoDate) {
    return undefined;
  }
  const timestamp = Date.parse(isoDate);
  return Number.isNaN(timestamp) ? undefined : timestamp;
}

/**
 * Calcula los días restantes dentro del periodo de gracia de 7 días para `PAST_DUE`.
 * Si el backend no envía `pastDueSince`, retorna `undefined` sin inventar fechas.
 */
export function calculateGracePeriodRemainingDays(
  pastDueSince?: string | null,
  now: Date = new Date(),
): number | undefined {
  const startMs = parseValidTimestamp(pastDueSince);
  if (startMs === undefined) {
    return undefined;
  }
  const elapsedDays = Math.floor(Math.max(0, now.getTime() - startMs) / MS_PER_DAY);
  return Math.max(0, PAST_DUE_GRACE_PERIOD_DAYS - elapsedDays);
}

/**
 * Calcula el reembolso estimado a partir de la fecha real de pago (`paidAt`, nunca `currentPeriodStart`).
 *
 * Política aprobada por el PO (US-17 / T-04.5):
 * 1. Ventana íntegra (<= 48 horas desde `paidAt`): 100 % de `amountMinor`.
 * 2. Ventana prorrateada (> 48 horas y < 30 días usados):
 *    `refundMinor = Math.trunc((amountMinor * (30 - usedDays)) / 30)` (truncado entero en centavos).
 * 3. Ciclo consumido (>= 30 días usados): `0` centavos (`eligible: false`, `EXPIRED_WINDOW`).
 * 4. Si `paidAt` no está disponible o `amountMinor <= 0`: retorna `undefined`.
 */
export function calculateRefundEstimate(
  paidAt: string | null | undefined,
  amountMinor: number,
  now: Date = new Date(),
): RefundEstimate | undefined {
  const paidMs = parseValidTimestamp(paidAt);
  if (paidMs === undefined || amountMinor <= 0) {
    return undefined;
  }
  const elapsedMs = Math.max(0, now.getTime() - paidMs);
  return computeRefundForElapsed(amountMinor, elapsedMs);
}

function computeRefundForElapsed(amountMinor: number, elapsedMs: number): RefundEstimate {
  const usedDays = Math.floor(elapsedMs / MS_PER_DAY);
  if (elapsedMs <= FULL_REFUND_WINDOW_HOURS * MS_PER_HOUR) {
    return { amountMinor, refundMinor: amountMinor, usedDays, policy: 'FULL_100_PERCENT', eligible: true };
  }
  if (usedDays >= BILLING_CYCLE_DAYS) {
    return { amountMinor, refundMinor: 0, usedDays, policy: 'EXPIRED_WINDOW', eligible: false };
  }
  const refundMinor = Math.trunc((amountMinor * (BILLING_CYCLE_DAYS - usedDays)) / BILLING_CYCLE_DAYS);
  return { amountMinor, refundMinor, usedDays, policy: 'PRORATED', eligible: refundMinor > 0 };
}
