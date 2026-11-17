export type ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR';

export type PlanCode = 'BASICO' | 'PRO' | 'ENTERPRISE';

export const PRO_MONTHLY_PRICE_LABEL = '$9.99 / mes';
export const ENTERPRISE_MONTHLY_PRICE_LABEL = '$29.99 / mes';

/** Plan al que lleva cualquier CTA de upgrade. */
export const UPGRADE_TARGET_PLAN: PlanCode = 'PRO';

export type QuotaLockReason =
  | 'PROFILE_LIMIT_REACHED'
  | 'LINK_LIMIT_REACHED'
  | 'PREMIUM_THEME_REQUIRED'
  | 'SCHEDULED_LINKS_REQUIRED'
  | 'REMOVE_BRANDING_REQUIRED'
  | 'ADVANCED_ANALYTICS_REQUIRED';

export interface QuotaLockContext {
  readonly reason: QuotaLockReason;
  readonly currentPlan: PlanCode;
  readonly title: string;
  readonly detail: string;
  readonly currentUsageLabel: string;
  readonly proBenefitLabel: string;
}

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: string;
  readonly timestamp: string;
  readonly traceId: string;
}
