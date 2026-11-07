import {
  ArgumentsHost,
  ForbiddenException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import {
  DefaultTemplateDeactivationException,
  InvalidHexColorException,
  InvalidTemplateDataException,
  InvalidTemplateSlugException,
  TemplateAlreadyExistsException,
  TemplateNotFoundException,
} from '../domain/exceptions/template-domain.exception.js';
import { ProblemDetailsFilter } from './problem-details.filter.js';

const PROBLEM_CONTENT_TYPE = 'application/problem+json';

function buildHost(
  path: string,
  headers?: Record<string, string | undefined>,
) {
  const response = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ originalUrl: path, headers }),
    }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('ProblemDetailsFilter', () => {
  const filter = new ProblemDetailsFilter();

  it('maps TemplateNotFoundException to 404 RFC 9457 with ERR_TEMPLATE_NOT_FOUND_404', () => {
    const { host, response } = buildHost('/api/v1/templates/unknown');

    filter.catch(new TemplateNotFoundException('unknown'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'https://errors.symbiolink.io/v1/template-not-found',
        title: 'Template Not Found',
        status: HttpStatus.NOT_FOUND,
        detail: "Template 'unknown' was not found.",
        instance: '/api/v1/templates/unknown',
        code: 'ERR_TEMPLATE_NOT_FOUND_404',
        timestamp: expect.any(String),
      }),
    );
  });

  it('maps TemplateAlreadyExistsException and DefaultTemplateDeactivationException to 409', () => {
    const { host, response } = buildHost('/api/v1/admin/templates');

    filter.catch(new TemplateAlreadyExistsException('dark'), host);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'ERR_TEMPLATE_ALREADY_EXISTS_409' }),
    );

    filter.catch(new DefaultTemplateDeactivationException('minimal'), host);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'ERR_DEFAULT_TEMPLATE_DEACTIVATION_409',
      }),
    );
  });

  it('maps domain validation exceptions to 422 Unprocessable Entity', () => {
    const { host, response } = buildHost('/api/v1/admin/templates');

    filter.catch(new InvalidTemplateSlugException('BAD SLUG'), host);
    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'ERR_TEMPLATE_SLUG_INVALID_422' }),
    );

    filter.catch(new InvalidHexColorException('not-a-color'), host);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'ERR_INVALID_HEX_COLOR_422' }),
    );

    filter.catch(new InvalidTemplateDataException('name is required'), host);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'ERR_VALIDATION_422' }),
    );
  });

  it('maps UnauthorizedException and ForbiddenException to 401 and 403 codes', () => {
    const { host, response } = buildHost('/api/v1/admin/templates');

    filter.catch(new UnauthorizedException('Missing account header'), host);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'ERR_UNAUTHENTICATED_401',
        detail: 'Missing account header',
      }),
    );

    filter.catch(new ForbiddenException('Admin role required'), host);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.json).toHaveBeenLastCalledWith(
      expect.objectContaining({
        code: 'ERR_FORBIDDEN_403',
        detail: 'Admin role required',
      }),
    );
  });

  it('hides internal details on unexpected errors behind 500 ERR_INTERNAL_500', () => {
    const { host, response } = buildHost('/api/v1/templates');

    filter.catch(new Error('mongodb://secret-password@cluster'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    const payload = response.json.mock.calls[0][0];
    expect(payload.code).toBe('ERR_INTERNAL_500');
    expect(payload.detail).toBe('An unexpected internal error occurred.');
    expect(JSON.stringify(payload)).not.toContain('secret-password');
  });

  it('includes traceId in ProblemDetails when x-correlation-id header is present', () => {
    const { host, response } = buildHost('/api/v1/templates/unknown', {
      'x-correlation-id': '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    });

    filter.catch(new TemplateNotFoundException('unknown'), host);

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'ERR_TEMPLATE_NOT_FOUND_404',
        traceId: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
      }),
    );
  });
});
