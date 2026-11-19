import {
  ArgumentsHost,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  AnalyticsValidationException,
  ProfileAccessDeniedException,
} from '../../domain/exceptions/analytics-domain.exception.js';
import { PROBLEM_CONTENT_TYPE } from './problem-code.model.js';
import { ProblemDetailsFilter } from './problem-details.filter.js';

function buildHost(path: string, correlationId?: string) {
  const response = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const headers: Record<string, string> = {};
  if (correlationId !== undefined) {
    headers['x-correlation-id'] = correlationId;
  }
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ originalUrl: path, headers }),
    }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('ProblemDetailsFilter (ms-analytics)', () => {
  const filter = new ProblemDetailsFilter();

  it('maps AnalyticsDomainException into RFC 9457 payload with its stable code', () => {
    const { host, response } = buildHost(
      '/api/v1/analytics/profiles/abc/dashboard',
      'corr-dom',
    );

    filter.catch(new ProfileAccessDeniedException(), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 403,
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
        traceId: 'corr-dom',
      }),
    );

    const validation = buildHost('/api/v1/analytics/visits');
    filter.catch(new AnalyticsValidationException('Bad date range'), validation.host);
    expect(validation.response.status).toHaveBeenCalledWith(422);
    expect(validation.response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 422,
        code: 'ERR_VALIDATION_422',
        detail: 'Bad date range',
      }),
    );
  });

  it('preserves structured RFC 9457 payload from HttpException and adds instance, timestamp, traceId', () => {
    const { host, response } = buildHost(
      '/api/v1/analytics/profiles/abc/dashboard',
      'corr-123',
    );
    const exception = new ForbiddenException({
      type: 'https://errors.symbiolink.io/v1/profile-access-denied',
      title: 'Profile Access Denied',
      status: 403,
      detail: 'Profile does not belong to the authenticated account',
      code: 'ERR_PROFILE_ACCESS_DENIED_403',
    });

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'https://errors.symbiolink.io/v1/profile-access-denied',
        title: 'Profile Access Denied',
        status: 403,
        detail: 'Profile does not belong to the authenticated account',
        instance: '/api/v1/analytics/profiles/abc/dashboard',
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
        traceId: 'corr-123',
        timestamp: expect.any(String),
      }),
    );
  });

  it('maps string HttpException and omits empty x-correlation-id', () => {
    const { host, response } = buildHost('/api/v1/analytics/visits', '   ');

    filter.catch(new UnauthorizedException('Token missing'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    const body = response.json.mock.calls[0][0];
    expect(body).toEqual(
      expect.objectContaining({
        type: 'https://errors.symbiolink.io/v1/unauthenticated',
        title: 'Unauthorized',
        status: 401,
        detail: 'Token missing',
        instance: '/api/v1/analytics/visits',
        code: 'ERR_UNAUTHENTICATED_401',
      }),
    );
    expect(body.traceId).toBeUndefined();
  });

  it('maps validation UnprocessableEntityException to ERR_VALIDATION_422', () => {
    const { host, response } = buildHost('/api/v1/analytics/visits');

    filter.catch(new UnprocessableEntityException('Invalid payload'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 422,
        code: 'ERR_VALIDATION_422',
        detail: 'Invalid payload',
      }),
    );
  });

  it('maps NotFoundException array messages to ERR_NOT_FOUND_404', () => {
    const { host, response } = buildHost('/unknown');

    filter.catch(
      new NotFoundException({ message: ['first error', 'second error'] }),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 404,
        code: 'ERR_NOT_FOUND_404',
        detail: 'first error; second error',
      }),
    );
  });

  it('hides unexpected internal errors behind generic 500 RFC 9457 payload', () => {
    const { host, response } = buildHost('/api/v1/analytics/visits');

    filter.catch(new Error('password authentication failed for user pg'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    const body = response.json.mock.calls[0][0];
    expect(body).toEqual(
      expect.objectContaining({
        type: 'https://errors.symbiolink.io/v1/internal-error',
        title: 'Internal Server Error',
        status: 500,
        detail: 'An unexpected internal error occurred.',
        instance: '/api/v1/analytics/visits',
        code: 'ERR_INTERNAL_500',
      }),
    );
    expect(JSON.stringify(body)).not.toContain('password authentication');
  });
});
