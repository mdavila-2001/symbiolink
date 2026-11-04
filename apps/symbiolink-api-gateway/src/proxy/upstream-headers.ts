import type { IncomingHttpHeaders } from 'node:http';

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);
const INTERNAL_HEADERS = new Set([
  'x-account-id',
  'x-user-role',
  'x-client-ip',
]);
const DROPPED_FROM_RESPONSE = new Set([...HOP_BY_HOP, 'content-encoding']);
const SET_COOKIE = 'set-cookie';
const CLIENT_IP_HEADER = 'x-client-ip';

interface HeaderTarget {
  setHeader(name: string, value: string | string[]): unknown;
}

export function buildUpstreamHeaders(
  incoming: IncomingHttpHeaders,
  clientIp: string,
): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming)) {
    if (
      value === undefined ||
      HOP_BY_HOP.has(name) ||
      INTERNAL_HEADERS.has(name)
    )
      continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  headers.set(CLIENT_IP_HEADER, clientIp);
  return headers;
}

export function copyResponseHeaders(
  upstream: Headers,
  target: HeaderTarget,
): void {
  for (const [name, value] of upstream) {
    if (name === SET_COOKIE || DROPPED_FROM_RESPONSE.has(name)) continue;
    target.setHeader(name, value);
  }
  const cookies = upstream.getSetCookie();
  if (cookies.length > 0) target.setHeader(SET_COOKIE, cookies);
}
