import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { isProblemDetails, isRfc9457ProblemError, normalizeProblem, Rfc9457ProblemError } from './problem-details.model';
import { parseRetryAfter } from './retry-after';

const FULL_PROBLEM = {
  type: 'https://errors.symbiolink.io/v1/account-locked',
  title: 'Account Locked',
  status: 423,
  detail: 'locked',
  instance: '/api/v1/auth/login',
  code: 'ERR_ACCOUNT_LOCKED_423',
  timestamp: '2026-11-07T20:43:06Z',
  traceId: '16bb32c6',
};

function failure(status: number, error: unknown, headers = new HttpHeaders()): HttpErrorResponse {
  return new HttpErrorResponse({ status, error, headers, url: 'http://localhost:3000/api/v1/x', statusText: 'Status' });
}

describe('normalizeProblem', () => {
  it('Given a service problem+json, When normalized, Then the body is preserved and the source is the service', () => {
    const error = normalizeProblem(failure(423, FULL_PROBLEM, new HttpHeaders({ 'Retry-After': '900' })));

    expect(error).toBeInstanceOf(Error);
    expect(isRfc9457ProblemError(error)).toBe(true);
    expect(error.problem).toEqual(FULL_PROBLEM);
    expect(error.retryAfterSeconds).toBe(900);
    expect(error.source).toBe('service');
  });

  it('Given a service body without traceId (ms-profile), When normalized, Then the missing fields are filled', () => {
    const { traceId: _omitted, ...withoutTrace } = FULL_PROBLEM;

    const error = normalizeProblem(failure(423, withoutTrace));

    expect(error.problem.traceId).toBe('n/a');
    expect(error.problem.code).toBe('ERR_ACCOUNT_LOCKED_423');
    expect(error.source).toBe('service');
  });

  it('Given the reduced gateway body, When normalized, Then a synthetic code marks it as gateway', () => {
    const body = { type: 'about:blank', title: 'Unauthorized', status: 401, detail: 'Token revoked', instance: '/api/v1/plans/me' };

    const error = normalizeProblem(failure(401, body));

    expect(error.problem.code).toBe('ERR_GATEWAY_401');
    expect(error.problem.detail).toBe('Token revoked');
    expect(error.source).toBe('gateway');
    expect(isProblemDetails(error.problem)).toBe(true);
  });

  it('Given an HTML or text body, When normalized, Then it still yields a complete problem', () => {
    const error = normalizeProblem(failure(502, '<html>Bad gateway</html>'));

    expect(error.problem.status).toBe(502);
    expect(isProblemDetails(error.problem)).toBe(true);
  });

  it('Given a network failure, When normalized, Then it is ERR_NETWORK_0 with no Retry-After', () => {
    const error = normalizeProblem(failure(0, new ProgressEvent('error')));

    expect(error.problem.code).toBe('ERR_NETWORK_0');
    expect(error.source).toBe('network');
    expect(error.retryAfterSeconds).toBeUndefined();
  });

  it('Given a missing Retry-After header, When normalized, Then the delay is undefined', () => {
    expect(normalizeProblem(failure(409, FULL_PROBLEM)).retryAfterSeconds).toBeUndefined();
  });
});

describe('isProblemDetails', () => {
  it('Given a complete body, When checked, Then it is accepted', () => {
    expect(isProblemDetails(FULL_PROBLEM)).toBe(true);
  });

  it.each([null, 'x', {}, { ...FULL_PROBLEM, status: '423' }, { ...FULL_PROBLEM, code: '' }])(
    'Given %j, When checked, Then it is rejected',
    (value) => {
      expect(isProblemDetails(value)).toBe(false);
    },
  );
});

describe('Rfc9457ProblemError', () => {
  it('Given a problem, When thrown, Then message and name come from it', () => {
    const error = new Rfc9457ProblemError(FULL_PROBLEM, 5, 'service');

    expect(error.message).toBe('locked');
    expect(error.name).toBe('Rfc9457ProblemError');
  });
});

describe('parseRetryAfter', () => {
  it.each([
    ['5', 5],
    ['900', 900],
    [null, undefined],
    ['0', undefined],
    ['-3', undefined],
    ['soon', undefined],
    ['1.5', undefined],
  ])('Given %j, When parsed, Then %j', (header, expected) => {
    expect(parseRetryAfter(header)).toBe(expected);
  });
});
