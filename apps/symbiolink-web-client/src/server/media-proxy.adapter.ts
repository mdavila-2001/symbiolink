import type { Request, RequestHandler, Response as ExpressResponse } from 'express';
import { badGatewayProblem, relay, type FetchLike } from './api-proxy.adapter';
import { DEFAULT_LOCAL_MEDIA_BUCKET } from './api-proxy.config';

export type { FetchLike };

const ALLOWED_METHODS = new Set(['GET', 'HEAD']);
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_BAD_GATEWAY = 502;
const PROBLEM_JSON = 'application/problem+json';
const BACKSLASH = '\\';

export interface LocalMediaProxyOptions {
  readonly targetOrigin: string;
  readonly timeoutMs: number;
  readonly allowedBucket?: string;
  readonly fetchFn?: FetchLike;
}

function pathnameOf(urlPath: string): string {
  const [pathname] = urlPath.split('?');
  return pathname;
}

function isTraversalSegment(rawSegment: string): boolean {
  try {
    const segment = decodeURIComponent(rawSegment);
    return segment === '..' || segment === '.' || segment.includes(BACKSLASH);
  } catch {
    return true;
  }
}

/** Rechaza `..`, `.` y `\` incluso codificados (`%2e%2e`); un `%` mal formado también es inseguro. */
export function hasUnsafePathSegment(urlPath: string): boolean {
  return pathnameOf(urlPath).split('/').some(isTraversalSegment);
}

/** Solo se sirven objetos dentro del bucket de media: nunca `/minio/health`, métricas ni otros buckets. */
export function isAllowedMediaPath(urlPath: string, bucket: string): boolean {
  const [, firstSegment, ...objectKey] = pathnameOf(urlPath).split('/');
  return firstSegment === bucket && objectKey.some((segment) => segment.length > 0);
}

export function buildMediaUpstreamUrl(reqUrl: string, targetOrigin: string): string {
  const normalized = reqUrl.startsWith('/') ? reqUrl : `/${reqUrl}`;
  return `${targetOrigin}${normalized}`;
}

async function forwardMediaRequest(
  req: Request,
  res: ExpressResponse,
  options: LocalMediaProxyOptions,
  fetchFn: FetchLike,
): Promise<void> {
  try {
    const targetUrl = buildMediaUpstreamUrl(req.url, options.targetOrigin);
    const upstream = await fetchFn(targetUrl, {
      method: req.method,
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    relay(upstream, res);
  } catch {
    res.status(HTTP_BAD_GATEWAY).type(PROBLEM_JSON).json(badGatewayProblem(req.originalUrl));
  }
}

export function createLocalMediaProxy(options: LocalMediaProxyOptions): RequestHandler {
  const fetchFn: FetchLike = options.fetchFn ?? ((url, init) => fetch(url, init));
  const bucket = options.allowedBucket ?? DEFAULT_LOCAL_MEDIA_BUCKET;
  return async (req, res) => {
    if (!ALLOWED_METHODS.has(req.method)) {
      res.status(HTTP_METHOD_NOT_ALLOWED).end();
      return;
    }
    if (hasUnsafePathSegment(req.url)) {
      res.status(HTTP_BAD_REQUEST).end();
      return;
    }
    if (!isAllowedMediaPath(req.url, bucket)) {
      res.status(HTTP_NOT_FOUND).end();
      return;
    }
    await forwardMediaRequest(req, res, options, fetchFn);
  };
}
