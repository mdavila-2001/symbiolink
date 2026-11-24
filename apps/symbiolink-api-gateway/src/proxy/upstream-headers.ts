import type { IncomingHttpHeaders } from 'node:http';
import type { Identity } from '../auth/identity.js';

const TRANSFER_ENCODING = 'transfer-encoding';
const CONTENT_LENGTH = 'content-length';
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  TRANSFER_ENCODING,
  'upgrade',
  'host',
]);
const INTERNAL_HEADERS = new Set([
  'x-account-id',
  'x-user-role',
  'x-client-ip',
]);
// The response length changes when fetch decodes content-encoding, so it is never copied back.
const DROPPED_FROM_RESPONSE = new Set([
  ...HOP_BY_HOP,
  CONTENT_LENGTH,
  'content-encoding',
]);
const SET_COOKIE = 'set-cookie';
const CLIENT_IP_HEADER = 'x-client-ip';
const ACCOUNT_ID_HEADER = 'x-account-id';
const USER_ROLE_HEADER = 'x-user-role';

interface HeaderTarget {
  setHeader(name: string, value: string | string[]): unknown;
}

function isForwardable(
  name: string,
  value: string | string[] | undefined,
): value is string | string[] {
  return (
    value !== undefined && !HOP_BY_HOP.has(name) && !INTERNAL_HEADERS.has(name)
  );
}

function applyIdentity(headers: Headers, identity: Identity | undefined): void {
  if (!identity) return;
  headers.set(ACCOUNT_ID_HEADER, identity.accountId);
  headers.set(USER_ROLE_HEADER, identity.role);
}

export function buildUpstreamHeaders(
  incoming: IncomingHttpHeaders,
  clientIp: string,
  identity?: Identity,
): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming)) {
    if (isForwardable(name, value))
      headers.set(name, [value].flat().join(', '));
  }
  // The body is streamed untouched, so the client's length stays valid and lets the upstream parse
  // multipart uploads (Django ignores a chunked form). A chunked client has no length to keep.
  if (incoming[TRANSFER_ENCODING] !== undefined) headers.delete(CONTENT_LENGTH);
  headers.set(CLIENT_IP_HEADER, clientIp);
  applyIdentity(headers, identity);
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
