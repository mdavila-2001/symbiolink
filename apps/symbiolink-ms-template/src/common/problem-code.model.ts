import type { TemplateDomainErrorCode } from '../domain/exceptions/template-domain.exception.js';

export type ProblemErrorCode =
  | TemplateDomainErrorCode
  | 'ERR_BAD_REQUEST_400'
  | 'ERR_UNAUTHENTICATED_401'
  | 'ERR_FORBIDDEN_403'
  | 'ERR_NOT_FOUND_404';

export interface ProblemDetailsPayload {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: ProblemErrorCode;
  readonly timestamp: string;
  readonly traceId?: string;
}

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';
export const ERROR_URI_BASE = 'https://errors.symbiolink.io/v1';
export const INTERNAL_ERROR_DETAIL = 'An unexpected internal error occurred.';
