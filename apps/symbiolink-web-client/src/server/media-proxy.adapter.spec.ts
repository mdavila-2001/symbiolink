// @vitest-environment node
import type { Request, Response as ExpressResponse } from 'express';
import { Readable, Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  buildMediaUpstreamUrl,
  createLocalMediaProxy,
  hasUnsafePathSegment,
  isAllowedMediaPath,
  type FetchLike,
} from './media-proxy.adapter';

const PROXY_OPTIONS = { targetOrigin: 'http://minio:9000', timeoutMs: 1000 } as const;
const WEBP_MIME = 'image/webp';

class FakeMediaResponse extends Writable {
  statusCode = 200;
  readonly headers = new Map<string, string | string[]>();
  readonly chunks: Buffer[] = [];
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
    this.chunks.push(Buffer.from(JSON.stringify(payload)));
    this.end();
  }
  override _write(chunk: Buffer, _encoding: BufferEncoding, done: () => void): void {
    this.chunks.push(chunk);
    done();
  }
}

function fakeReq(method: string, url: string): Request {
  const req = Readable.from([]) as unknown as Request;
  req.method = method;
  req.url = url;
  req.originalUrl = `/media-local${url}`;
  return req;
}

describe('media proxy path safety', () => {
  it('flags dot segments cleanly while allowing presigned query paths', () => {
    expect(hasUnsafePathSegment('/symbiolink-media/a/b/c.webp?X-Amz-Signature=1')).toBe(false);
    expect(hasUnsafePathSegment('/symbiolink-media/../secret')).toBe(true);
    expect(buildMediaUpstreamUrl('symbiolink-media/file.webp', 'http://minio:9000')).toBe(
      'http://minio:9000/symbiolink-media/file.webp',
    );
  });
});

describe('media proxy path allowlist', () => {
  it('detects encoded and backslash traversal that the plain split misses', () => {
    expect(hasUnsafePathSegment('/symbiolink-media/%2e%2e/minio/health/live')).toBe(true);
    expect(hasUnsafePathSegment('/symbiolink-media/%2E%2e/x')).toBe(true);
    expect(hasUnsafePathSegment('/symbiolink-media/a%5Cb')).toBe(true);
    expect(hasUnsafePathSegment('/symbiolink-media/%E0%A4%A')).toBe(true);
  });

  it('only allows object paths inside the media bucket', () => {
    expect(isAllowedMediaPath('/symbiolink-media/acc/prof/hash.webp?X-Amz-Signature=1', 'symbiolink-media')).toBe(true);
    expect(isAllowedMediaPath('/minio/health/live', 'symbiolink-media')).toBe(false);
    expect(isAllowedMediaPath('/symbiolink-media', 'symbiolink-media')).toBe(false);
    expect(isAllowedMediaPath('/symbiolink-media-evil/x.webp', 'symbiolink-media')).toBe(false);
  });
});

describe('createLocalMediaProxy', () => {
  it('forwards GET presigned requests to MinIO preserving query params and content-type', async () => {
    const calledUrls: string[] = [];
    const fetchFn: FetchLike = async (url) => {
      calledUrls.push(url);
      return new Response(Uint8Array.from([1, 2, 3]), {
        status: 200,
        headers: { 'content-type': WEBP_MIME },
      });
    };
    const handler = createLocalMediaProxy({ ...PROXY_OPTIONS, fetchFn });
    const res = new FakeMediaResponse();
    const done = new Promise<void>((resolve) => res.once('finish', resolve));

    await handler(
      fakeReq('GET', '/symbiolink-media/acc/prof/hash.webp?X-Amz-Signature=sig'),
      res as unknown as ExpressResponse,
      () => undefined,
    );
    await done;

    expect(calledUrls).toEqual(['http://minio:9000/symbiolink-media/acc/prof/hash.webp?X-Amz-Signature=sig']);
    expect(res.statusCode).toBe(200);
    expect(res.headers.get('content-type')).toBe(WEBP_MIME);
  });

  it('rejects non-GET/HEAD methods with 405 and dot segments with 400', async () => {
    const handler = createLocalMediaProxy(PROXY_OPTIONS);
    const postRes = new FakeMediaResponse();
    await handler(fakeReq('POST', '/symbiolink-media/x.webp'), postRes as unknown as ExpressResponse, () => undefined);
    expect(postRes.statusCode).toBe(405);

    const traversalRes = new FakeMediaResponse();
    await handler(fakeReq('GET', '/symbiolink-media/../x.webp'), traversalRes as unknown as ExpressResponse, () => undefined);
    expect(traversalRes.statusCode).toBe(400);
  });

  it('answers 404 for paths outside the media bucket without calling MinIO', async () => {
    let calls = 0;
    const fetchFn: FetchLike = async () => {
      calls += 1;
      return new Response('ok');
    };
    const handler = createLocalMediaProxy({ ...PROXY_OPTIONS, fetchFn });
    const res = new FakeMediaResponse();

    await handler(fakeReq('GET', '/minio/health/live'), res as unknown as ExpressResponse, () => undefined);

    expect(res.statusCode).toBe(404);
    expect(calls).toBe(0);
  });

  it('never follows upstream redirects on its own', async () => {
    let redirectMode: RequestRedirect | undefined;
    const fetchFn: FetchLike = async (_url, init) => {
      redirectMode = init.redirect;
      return new Response(null, { status: 204 });
    };
    const handler = createLocalMediaProxy({ ...PROXY_OPTIONS, fetchFn });
    const res = new FakeMediaResponse();
    const done = new Promise<void>((resolve) => res.once('finish', resolve));

    await handler(fakeReq('GET', '/symbiolink-media/a.webp'), res as unknown as ExpressResponse, () => undefined);
    await done;

    expect(redirectMode).toBe('manual');
  });

  it('returns 502 ProblemDetails when MinIO is unreachable', async () => {
    const fetchFn: FetchLike = async () => Promise.reject(new Error('connect ECONNREFUSED'));
    const handler = createLocalMediaProxy({ ...PROXY_OPTIONS, fetchFn });
    const res = new FakeMediaResponse();

    await handler(fakeReq('GET', '/symbiolink-media/missing.webp'), res as unknown as ExpressResponse, () => undefined);

    expect(res.statusCode).toBe(502);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
  });
});
