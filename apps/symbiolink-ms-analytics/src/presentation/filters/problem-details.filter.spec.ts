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

  it('maps AnalyticsDomainException into RFC 9457 payload', () => {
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

    const validationHost = buildHost('/api/v1/analytics/visits');
    filter.catch(new AnalyticsValidationException('Bad date range'), validationHost.host);
    expect(validationHost.response.status).toHaveBeenCalledWith(422);
    expect(validationHost.response.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 422, code: 'ERR_VALIDATION_422', detail: 'Bad date range' }),
    );
  });

  it('preserves structured RFC 9457 payload from HttpException', () => {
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
        code: 'ERR_PROFILE_ACCESS_DENIED_403',
        traceId: 'corr-123',
      }),
    );
  });

  it('maps UnauthorizedException, UnprocessableEntityException, NotFoundException and hides internals', () => {
    const unauth = buildHost('/api/v1/analytics/visits', '   ');
    filter.catch(new UnauthorizedException('Token missing'), unauth.host);
    expect(unauth.response.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);

    const invalid = buildHost('/api/v1/analytics/visits');
    filter.catch(new UnprocessableEntityException('Invalid payload'), invalid.host);
    expect(invalid.response.status).toHaveBeenCalledWith(HttpStatus.UNPROCESSABLE_ENTITY);

    const notFound = buildHost('/unknown');
    filter.catch(new NotFoundException({ message: ['first', 'second'] }), notFound.host);
    expect(notFound.response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);

    const internal = buildHost('/api/v1/analytics/visits');
    filter.catch(new Error('password authentication failed for user pg'), internal.host);
    expect(internal.response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(JSON.stringify(internal.response.json.mock.calls[0][0])).not.toContain('password');
  });
});
