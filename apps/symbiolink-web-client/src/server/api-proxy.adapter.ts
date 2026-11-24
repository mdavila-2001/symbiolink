import type { Request, RequestHandler, Response as ExpressResponse } from 'express';
import { randomUUID } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);
// `content-length` se reenvía: sin él el cuerpo viaja chunked y Django no lee el multipart (422 en ms-media).
const DROPPED_FROM_REQUEST = new Set([...HOP_BY_HOP, 'host']);
// fetch ya descomprimió el cuerpo: reenviar `content-encoding`/`content-length` lo corrompería.
const DROPPED_FROM_RESPONSE = new Set([...HOP_BY_HOP, 'content-encoding', 'content-length']);
const SET_COOKIE = 'set-cookie';
const PROBLEM_JSON = 'application/problem+json';
const BAD_GATEWAY = 502;
const ABOUT_BLANK = 'about:blank';

export const GATEWAY_UNREACHABLE_CODE = 'ERR_API_GATEWAY_UNREACHABLE_502';

type UpstreamInit = RequestInit & { duplex?: 'half' };
export type FetchLike = (url: string, init: UpstreamInit) => Promise<Response>;

export interface ApiProxyOptions {
  readonly gatewayUrl: string;
  readonly timeoutMs: number;
  readonly fetchFn?: FetchLike;
}

export interface HeaderTarget {
  setHeader(name: string, value: string | string[]): unknown;
}

export interface UpstreamRequest {
  readonly url: string;
  readonly init: UpstreamInit;
}

export function buildUpstreamHeaders(incoming: IncomingHttpHeaders): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming)) {
    if (value !== undefined && !DROPPED_FROM_REQUEST.has(name)) headers.set(name, [value].flat().join(', '));
  }
  return headers;
}

export function carriesBody(headers: IncomingHttpHeaders): boolean {
  const length = headers['content-length'];
  return (length !== undefined && length !== '0') || headers['transfer-encoding'] !== undefined;
}

/** El `mount` de Express recorta `req.url`: la ruta completa para el gateway sale de `originalUrl`. */
export function buildUpstreamRequest(req: Request, options: ApiProxyOptions): UpstreamRequest {
  const init: UpstreamInit = {
    method: req.method,
    headers: buildUpstreamHeaders(req.headers),
    redirect: 'manual',
    signal: AbortSignal.timeout(options.timeoutMs),
  };
  if (carriesBody(req.headers)) {
    init.body = Readable.toWeb(req) as unknown as BodyInit;
    init.duplex = 'half';
  }
  return { url: `${options.gatewayUrl}${req.originalUrl}`, init };
}

export function copyResponseHeaders(upstream: Headers, target: HeaderTarget): void {
  for (const [name, value] of upstream) {
    if (name !== SET_COOKIE && !DROPPED_FROM_RESPONSE.has(name)) target.setHeader(name, value);
  }
  const cookies = upstream.getSetCookie();
  if (cookies.length > 0) target.setHeader(SET_COOKIE, cookies);
}

export function badGatewayProblem(instance: string): Record<string, unknown> {
  return {
    type: ABOUT_BLANK,
    title: 'Bad Gateway',
    status: BAD_GATEWAY,
    detail: 'The API gateway is unreachable from the web server.',
    instance,
    code: GATEWAY_UNREACHABLE_CODE,
    timestamp: new Date().toISOString(),
    traceId: randomUUID(),
  };
}

export function relay(upstream: Response, res: ExpressResponse): void {
  res.statusCode = upstream.status;
  copyResponseHeaders(upstream.headers, res);
  if (upstream.body === null) {
    res.end();
    return;
  }
  const source = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
  source.on('error', () => res.destroy());
  source.pipe(res);
}

export function createApiProxy(options: ApiProxyOptions): RequestHandler {
  const fetchFn: FetchLike = options.fetchFn ?? ((url, init) => fetch(url, init));
  return async (req, res) => {
    try {
      const { url, init } = buildUpstreamRequest(req, options);
      relay(await fetchFn(url, init), res);
    } catch {
      res.status(BAD_GATEWAY).type(PROBLEM_JSON).json(badGatewayProblem(req.originalUrl));
    }
  };
}
