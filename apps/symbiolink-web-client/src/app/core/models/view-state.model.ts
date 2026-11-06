export type ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR';

export type PlanCode = 'BASICO' | 'PRO';

export const PRO_MONTHLY_PRICE_LABEL = '$6.99/mes';
export const PRO_PLAN_UPGRADE_LABEL = `Actualizar a Plan Pro (${PRO_MONTHLY_PRICE_LABEL})`;

/** Plan al que apunta el aviso de cuota cuando el usuario decide actualizar. */
export const UPGRADE_TARGET_PLAN: PlanCode = 'PRO';

export type QuotaLockReason = 'PROFILE_LIMIT_REACHED' | 'LINK_LIMIT_REACHED' | 'PREMIUM_THEME_REQUIRED';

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
