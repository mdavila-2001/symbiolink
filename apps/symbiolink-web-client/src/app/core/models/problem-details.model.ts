import type { HttpErrorResponse } from '@angular/common/http';
import { parseRetryAfter } from './retry-after';
import type { ProblemDetails } from './view-state.model';

export type ProblemSource = 'service' | 'gateway' | 'network';

const NETWORK_ERROR_STATUS = 0;
const NETWORK_ERROR_CODE = 'ERR_NETWORK_0';
const NOT_AVAILABLE = 'n/a';
const ABOUT_BLANK = 'about:blank';

/** Error de dominio de la capa HTTP: siempre una instancia de `Error` (Sonar S6544). */
export class Rfc9457ProblemError extends Error {
  constructor(
    readonly problem: ProblemDetails,
    readonly retryAfterSeconds: number | undefined,
    readonly source: ProblemSource,
  ) {
    super(problem.detail);
    this.name = 'Rfc9457ProblemError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Cumple el contrato completo de ProblemDetails (los servicios con traceId lo cumplen tal cual). */
export function isProblemDetails(value: unknown): value is ProblemDetails {
  return (
    isRecord(value) &&
    typeof value['status'] === 'number' &&
    ['type', 'title', 'detail', 'instance', 'code', 'timestamp', 'traceId'].every(
      (key) => readString(value, key) !== undefined,
    )
  );
}

function completeProblem(body: Record<string, unknown>, response: HttpErrorResponse): ProblemDetails {
  return {
    type: readString(body, 'type') ?? ABOUT_BLANK,
    title: readString(body, 'title') ?? `HTTP ${response.status}`,
    status: typeof body['status'] === 'number' ? body['status'] : response.status,
    detail: readString(body, 'detail') ?? response.message,
    instance: readString(body, 'instance') ?? response.url ?? NOT_AVAILABLE,
    code: readString(body, 'code') ?? `ERR_GATEWAY_${response.status}`,
    timestamp: readString(body, 'timestamp') ?? new Date().toISOString(),
    traceId: readString(body, 'traceId') ?? NOT_AVAILABLE,
  };
}

function networkProblem(response: HttpErrorResponse): ProblemDetails {
  return {
    type: ABOUT_BLANK,
    title: 'Network Error',
    status: NETWORK_ERROR_STATUS,
    detail: 'No se pudo contactar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    instance: response.url ?? NOT_AVAILABLE,
    code: NETWORK_ERROR_CODE,
    timestamp: new Date().toISOString(),
    traceId: NOT_AVAILABLE,
  };
}

function sourceOf(body: unknown): ProblemSource {
  return isRecord(body) && readString(body, 'code') !== undefined ? 'service' : 'gateway';
}

/** Unifica problem+json de los servicios, el cuerpo reducido del gateway y los fallos de red. */
export function normalizeProblem(response: HttpErrorResponse): Rfc9457ProblemError {
  const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
  if (response.status === NETWORK_ERROR_STATUS) {
    return new Rfc9457ProblemError(networkProblem(response), retryAfter, 'network');
  }
  const body: unknown = response.error;
  const fields = isRecord(body) ? body : {};
  return new Rfc9457ProblemError(completeProblem(fields, response), retryAfter, sourceOf(body));
}

/** Problema originado en el propio cliente (p. ej. un token ilegible), con el mismo contrato que uno del servidor. */
export function localProblem(status: number, code: string, detail: string): Rfc9457ProblemError {
  const problem: ProblemDetails = {
    type: ABOUT_BLANK,
    title: 'Client Error',
    status,
    detail,
    instance: 'client',
    code,
    timestamp: new Date().toISOString(),
    traceId: NOT_AVAILABLE,
  };
  return new Rfc9457ProblemError(problem, undefined, 'network');
}

export function isRfc9457ProblemError(value: unknown): value is Rfc9457ProblemError {
  return value instanceof Rfc9457ProblemError;
}
