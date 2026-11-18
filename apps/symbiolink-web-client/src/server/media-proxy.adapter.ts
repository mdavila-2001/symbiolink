import type { Request, RequestHandler, Response as ExpressResponse } from 'express';
import { badGatewayProblem, relay, type FetchLike } from './api-proxy.adapter';

export type { FetchLike };

const ALLOWED_METHODS = new Set(['GET', 'HEAD']);
const HTTP_BAD_REQUEST = 400;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_BAD_GATEWAY = 502;
const PROBLEM_JSON = 'application/problem+json';

export interface LocalMediaProxyOptions {
  readonly targetOrigin: string;
  readonly timeoutMs: number;
  readonly fetchFn?: FetchLike;
}

export function hasUnsafePathSegment(urlPath: string): boolean {
  const [pathname] = urlPath.split('?');
  return pathname.split('/').some((segment) => segment === '..' || segment === '.');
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
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    relay(upstream, res);
  } catch {
    res.status(HTTP_BAD_GATEWAY).type(PROBLEM_JSON).json(badGatewayProblem(req.originalUrl));
  }
}

export function createLocalMediaProxy(options: LocalMediaProxyOptions): RequestHandler {
  const fetchFn: FetchLike = options.fetchFn ?? ((url, init) => fetch(url, init));
  return async (req, res) => {
    if (!ALLOWED_METHODS.has(req.method)) {
      res.status(HTTP_METHOD_NOT_ALLOWED).end();
      return;
    }
    if (hasUnsafePathSegment(req.url)) {
      res.status(HTTP_BAD_REQUEST).end();
      return;
    }
    await forwardMediaRequest(req, res, options, fetchFn);
  };
}
