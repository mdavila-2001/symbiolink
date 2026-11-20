export type AnalyticsProblemErrorCode =
  | 'ERR_BAD_REQUEST_400'
  | 'ERR_UNAUTHENTICATED_401'
  | 'ERR_FORBIDDEN_403'
  | 'ERR_PROFILE_ACCESS_DENIED_403'
  | 'ERR_ANALYTICS_PERIOD_RESTRICTED_403'
  | 'ERR_NOT_FOUND_404'
  | 'ERR_VALIDATION_422'
  | 'ERR_INTERNAL_500'
  | 'ERR_ANALYTICS_BROKER_UNAVAILABLE_503';

export interface ProblemDetailsPayload {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: string;
  readonly timestamp: string;
  readonly traceId?: string;
}

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';
export const ERROR_URI_BASE = 'https://errors.symbiolink.io/v1';
export const INTERNAL_ERROR_DETAIL = 'An unexpected internal error occurred.';
