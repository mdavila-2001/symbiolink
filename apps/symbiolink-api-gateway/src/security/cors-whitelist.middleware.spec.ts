import { ForbiddenException, HttpStatus } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { CorsWhitelistMiddleware } from './cors-whitelist.middleware.js';

const ALLOWED_ORIGIN = 'http://localhost:4200';
const EVIL_ORIGIN = 'http://evil.test';

function buildRequest(method: string, origin?: string): Request {
  return { method, headers: origin ? { origin } : {} } as unknown as Request;
}

function buildResponse() {
  const headers: Record<string, string> = {};
  const response = {
    headers,
    setHeader: (name: string, value: string) => void (headers[name] = value),
    sendStatus: vi.fn(),
  };
  return response as typeof response & Response;
}

describe('CorsWhitelistMiddleware', () => {
  const middleware = new CorsWhitelistMiddleware({
    corsAllowedOrigins: [ALLOWED_ORIGIN],
  });
  let next: NextFunction;

  beforeEach(() => {
    next = vi.fn();
  });

  it('lets requests without Origin pass untouched', () => {
    const response = buildResponse();

    middleware.use(buildRequest('GET'), response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(response.headers['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it('echoes the origin and varies on it when the origin is whitelisted', () => {
    const response = buildResponse();

    middleware.use(buildRequest('GET', ALLOWED_ORIGIN), response, next);

    expect(response.headers['Access-Control-Allow-Origin']).toBe(
      ALLOWED_ORIGIN,
    );
    expect(response.headers['Vary']).toBe('Origin');
    expect(next).toHaveBeenCalledOnce();
  });

  it('exposes Retry-After and Location so browser clients can read them', () => {
    const response = buildResponse();

    middleware.use(buildRequest('GET', ALLOWED_ORIGIN), response, next);

    expect(response.headers['Access-Control-Expose-Headers']).toBe(
      'Retry-After,Location',
    );
  });

  it('never exposes headers to an untrusted origin', () => {
    const response = buildResponse();

    expect(() =>
      middleware.use(buildRequest('GET', EVIL_ORIGIN), response, next),
    ).toThrow(ForbiddenException);
    expect(response.headers['Access-Control-Expose-Headers']).toBeUndefined();
  });

  it('rejects an untrusted origin with 403 and never reaches next', () => {
    const attempt = () =>
      middleware.use(buildRequest('GET', EVIL_ORIGIN), buildResponse(), next);

    expect(attempt).toThrow(ForbiddenException);
    expect(next).not.toHaveBeenCalled();
  });

  it('answers a whitelisted preflight with 204 without delegating', () => {
    const response = buildResponse();

    middleware.use(buildRequest('OPTIONS', ALLOWED_ORIGIN), response, next);

    expect(response.sendStatus).toHaveBeenCalledWith(HttpStatus.NO_CONTENT);
    expect(next).not.toHaveBeenCalled();
  });
});
