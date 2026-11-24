import type { ServiceName } from '../config/gateway-config.js';
import { hasDotSegments } from './path-safety.js';

const API_PREFIX = ['api', 'v1'] as const;
const GO_PREFIX = ['go'] as const;
const PAYMENTS_WEBHOOK_PREFIX = ['payments', 'webhooks'] as const;

const ROUTES: ReadonlyArray<readonly [readonly string[], ServiceName]> = [
  [['auth'], 'identity'],
  [['admin', 'users'], 'identity'],
  [['admin', 'plans'], 'plan'],
  [['admin', 'templates'], 'template'],
  [['admin', 'payments'], 'payment'],
  [['admin', 'link-sources'], 'profile'],
  [['link-sources'], 'profile'],
  [['profiles'], 'profile'],
  [['public', 'profiles'], 'profile'],
  [['go'], 'profile'],
  [['plans'], 'plan'],
  [['payments'], 'payment'],
  [['media'], 'media'],
  [['templates'], 'template'],
  [['analytics'], 'analytics'],
];

function startsWith(
  segments: readonly string[],
  prefix: readonly string[],
): boolean {
  return prefix.every((part, index) => segments[index] === part);
}

export function resolveService(path: string): ServiceName | undefined {
  const [pathname] = path.split('?');
  if (hasDotSegments(pathname)) return undefined;
  const segments = pathname.split('/');
  const afterRoot = segments.slice(1);
  if (segments[0] !== '') return undefined;
  if (startsWith(afterRoot, GO_PREFIX)) return 'profile';
  if (!startsWith(afterRoot, API_PREFIX)) return undefined;
  const rest = afterRoot.slice(API_PREFIX.length);
  if (startsWith(rest, PAYMENTS_WEBHOOK_PREFIX)) return undefined;
  return ROUTES.find(([prefix]) => startsWith(rest, prefix))?.[1];
}
