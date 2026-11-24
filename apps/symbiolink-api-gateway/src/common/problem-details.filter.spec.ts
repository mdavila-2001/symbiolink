import {
  ArgumentsHost,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  PayloadTooLargeException,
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

  it('keeps a stable machine code carried by the exception response', () => {
    const { host, response } = buildHost('/api/v1/media/upload');

    filter.catch(
      new PayloadTooLargeException({ message: 'Too big', code: 'ERR_PAYLOAD_TOO_LARGE_413' }),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.PAYLOAD_TOO_LARGE);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: 413, detail: 'Too big', code: 'ERR_PAYLOAD_TOO_LARGE_413' }),
    );
  });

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

  it('maps express body-parser SyntaxError (status 400) to RFC 9457 Bad Request', () => {
    const { host, response } = buildHost('/api/v1/analytics/visits');
    const syntaxErr = Object.assign(
      new SyntaxError('Unexpected token } in JSON at position 12'),
      { status: 400, statusCode: 400 },
    );

    filter.catch(syntaxErr, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    expect(response.json).toHaveBeenCalledWith({
      type: 'about:blank',
      title: 'Bad Request',
      status: HttpStatus.BAD_REQUEST,
      detail: 'Unexpected token } in JSON at position 12',
      instance: '/api/v1/analytics/visits',
    });
  });

  it('maps express PayloadTooLargeError (status 413) to RFC 9457 Payload Too Large', () => {
    const { host, response } = buildHost('/api/v1/analytics/visits');
    const oversizedErr = Object.assign(new Error('request entity too large'), {
      status: 413,
      statusCode: 413,
    });

    filter.catch(oversizedErr, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.PAYLOAD_TOO_LARGE);
    expect(response.type).toHaveBeenCalledWith(PROBLEM_CONTENT_TYPE);
    expect(response.json).toHaveBeenCalledWith({
      type: 'about:blank',
      title: 'Payload Too Large',
      status: HttpStatus.PAYLOAD_TOO_LARGE,
      detail: 'request entity too large',
      instance: '/api/v1/analytics/visits',
    });
  });

  it('redacts detail for non-HttpException errors with 5xx status property', () => {
    const { host, response } = buildHost('/boom-502');
    const upstreamErr = Object.assign(new Error('secret upstream stack'), {
      statusCode: 502,
    });

    filter.catch(upstreamErr, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_GATEWAY);
    const body = response.json.mock.calls[0][0];
    expect(body.detail).toBe('Unexpected error');
    expect(JSON.stringify(body)).not.toContain('secret upstream');
  });
});
