import type { AccountQuotaSummary } from './bio-link.model';
import type { PlanCode } from './view-state.model';

export type PlanTier = PlanCode;

/** `maxActiveLinks = -1` en ms-plan significa ilimitado. */
export const UNLIMITED_LIMIT_MARKER = -1;
export const UNLIMITED_QUOTA = Number.POSITIVE_INFINITY;

export interface PlanEntitlementsDto {
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly premiumTemplates: boolean;
  readonly removeBranding: boolean;
  readonly scheduledLinks: boolean;
  readonly advancedAnalytics: boolean;
}

/** Respuesta de `GET /plans/me`, `POST /plans/upgrade` y `POST /plans/downgrade` (ms-plan). */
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
    monthlyPriceLabel: monthlyPriceLabel(plan),
  };
}

export function quotaLimitLabel(limit: number): string {
  return Number.isFinite(limit) ? String(limit) : '∞';
}
