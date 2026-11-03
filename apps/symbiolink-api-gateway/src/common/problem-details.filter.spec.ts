import {
  ArgumentsHost,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ProblemDetailsFilter } from './problem-details.filter.js';

const PROBLEM_CONTENT_TYPE = 'application/problem+json';

function buildHost(path: string) {
  const response = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ originalUrl: path }),
    }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('ProblemDetailsFilter', () => {
  const filter = new ProblemDetailsFilter();

  it('maps an HttpException to an RFC 9457 body', () => {
    const { host, response } = buildHost('/api/v1/auth/login');

    filter.catch(new ForbiddenException('Origin not allowed'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    expect(response.json).toHaveBeenCalledWith({
      type: 'about:blank',
      title: 'Forbidden',
      status: HttpStatus.FORBIDDEN,
      detail: 'Origin not allowed',
      instance: '/api/v1/auth/login',
    });
  });

  it('uses the status phrase as detail when the exception has no custom message', () => {
    const { host, response } = buildHost('/missing');

    filter.catch(new NotFoundException(), host);

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        status: HttpStatus.NOT_FOUND,
        title: 'Not Found',
      }),
    );
  });

  it('hides internals of unexpected errors behind a generic 500', () => {
    const { host, response } = buildHost('/boom');

    filter.catch(new Error('database password is hunter2'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    const body = response.json.mock.calls[0][0];
    expect(body.detail).toBe('Unexpected error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});
