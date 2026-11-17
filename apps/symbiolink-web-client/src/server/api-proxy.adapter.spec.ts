// @vitest-environment node
import type { Request, Response as ExpressResponse } from 'express';
import { Readable, Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { isProblemDetails } from '../app/core/models/problem-details.model';
import {
  badGatewayProblem,
  buildUpstreamHeaders,
  buildUpstreamRequest,
  carriesBody,
  copyResponseHeaders,
  createApiProxy,
  type FetchLike,
} from './api-proxy.adapter';

const OPTIONS = { gatewayUrl: 'http://api-gateway:3000', timeoutMs: 1000 } as const;
const PROBLEM_JSON = 'application/problem+json';

class FakeResponse extends Writable {
  statusCode = 200;
  readonly headers = new Map<string, string | string[]>();
  body = '';
  setHeader(name: string, value: string | string[]): this {
    this.headers.set(name, value);
    return this;
  }
  status(code: number): this {
    this.statusCode = code;
    return this;
  }
  type(value: string): this {
    return this.setHeader('content-type', value);
  }
  json(payload: unknown): void {
    this.body = JSON.stringify(payload);
    this.end();
  }
  override _write(chunk: Buffer, _encoding: BufferEncoding, done: () => void): void {
    this.body += chunk.toString('utf8');
    done();
  }
}

function fakeRequest(method: string, originalUrl: string, headers: Record<string, string>, payload = ''): Request {
  const stream = Readable.from(payload.length > 0 ? [Buffer.from(payload)] : []);
  return Object.assign(stream, { method, originalUrl, url: originalUrl, headers }) as unknown as Request;
}

function finished(response: FakeResponse): Promise<void> {
  return new Promise((resolve) => response.once('finish', resolve));
}

describe('buildUpstreamHeaders', () => {
  it('drops hop-by-hop headers and host but keeps content-length and the caller identity', () => {
    const headers = buildUpstreamHeaders({
      host: 'localhost:4200',
      connection: 'keep-alive',
      'content-length': '12',
      authorization: 'Bearer token',
      'content-type': 'application/json',
      origin: 'http://localhost:4200',
      'x-forwarded': ['a', 'b'],
    });
    expect([...headers.keys()].sort()).toEqual([
      'authorization',
      'content-length',
      'content-type',
      'origin',
      'x-forwarded',
    ]);
    expect(headers.get('x-forwarded')).toBe('a, b');
  });
});

describe('carriesBody', () => {
  it('is true for a positive content-length or a chunked body', () => {
    expect(carriesBody({ 'content-length': '12' })).toBe(true);
    expect(carriesBody({ 'transfer-encoding': 'chunked' })).toBe(true);
  });

  it('is false without body headers or with an empty body', () => {
    expect(carriesBody({})).toBe(false);
    expect(carriesBody({ 'content-length': '0' })).toBe(false);
  });
});

describe('buildUpstreamRequest', () => {
  it('maps a GET to the gateway url keeping the query and sends no body', () => {
    const request = buildUpstreamRequest(fakeRequest('GET', '/api/v1/plans/me?x=1', {}), OPTIONS);
    expect(request.url).toBe('http://api-gateway:3000/api/v1/plans/me?x=1');
    expect(request.init.method).toBe('GET');
    expect(request.init.body).toBeUndefined();
    expect(request.init.redirect).toBe('manual');
  });

  it('streams the body of a POST with half duplex', () => {
    const request = buildUpstreamRequest(
      fakeRequest('POST', '/api/v1/auth/login', { 'content-length': '2' }, '{}'),
      OPTIONS,
    );
    expect(request.init.body).toBeInstanceOf(ReadableStream);
    expect(request.init.duplex).toBe('half');
  });
});

describe('copyResponseHeaders', () => {
  it('keeps Retry-After, Location and the content type but drops transport headers', () => {
    const upstream = new Headers({
      'retry-after': '5',
      location: '/api/v1/profiles/1',
      'content-type': PROBLEM_JSON,
      'content-encoding': 'gzip',
      'content-length': '10',
      'transfer-encoding': 'chunked',
    });
    upstream.append('set-cookie', 'a=1');
    upstream.append('set-cookie', 'b=2');
    const target = new FakeResponse();
    copyResponseHeaders(upstream, target);
    expect([...target.headers.keys()].sort()).toEqual(['content-type', 'location', 'retry-after', 'set-cookie']);
    expect(target.headers.get('set-cookie')).toEqual(['a=1', 'b=2']);
  });
});

describe('badGatewayProblem', () => {
  it('satisfies the full ProblemDetails contract of the web client', () => {
    const problem = badGatewayProblem('/api/v1/plans/me');
    expect(isProblemDetails(problem)).toBe(true);
    expect(problem).toMatchObject({ status: 502, code: 'ERR_API_GATEWAY_UNREACHABLE_502' });
  });
});

describe('createApiProxy', () => {
  it('relays status, headers and body of the gateway response', async () => {
    const fetchFn: FetchLike = () =>
      Promise.resolve(
        new Response('{"code":"ERR_ENTITLEMENTS_NOT_READY_409"}', {
          status: 409,
          headers: { 'retry-after': '5', 'content-type': PROBLEM_JSON },
        }),
      );
    const response = new FakeResponse();
    const done = finished(response);
    await createApiProxy({ ...OPTIONS, fetchFn })(fakeRequest('POST', '/api/v1/profiles', {}), response as unknown as ExpressResponse, () => undefined);
    await done;
    expect(response.statusCode).toBe(409);
    expect(response.headers.get('retry-after')).toBe('5');
    expect(response.body).toContain('ERR_ENTITLEMENTS_NOT_READY_409');
  });

  it('answers a 502 problem when the gateway is unreachable', async () => {
    const fetchFn: FetchLike = () => Promise.reject(new Error('connect ECONNREFUSED'));
    const response = new FakeResponse();
    const done = finished(response);
    await createApiProxy({ ...OPTIONS, fetchFn })(fakeRequest('GET', '/api/v1/plans/me', {}), response as unknown as ExpressResponse, () => undefined);
    await done;
    expect(response.statusCode).toBe(502);
    expect(response.headers.get('content-type')).toBe(PROBLEM_JSON);
    expect(JSON.parse(response.body)).toMatchObject({ code: 'ERR_API_GATEWAY_UNREACHABLE_502' });
  });
});
