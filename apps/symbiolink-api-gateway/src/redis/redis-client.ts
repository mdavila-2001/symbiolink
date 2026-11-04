import { Logger } from '@nestjs/common';
import { Redis } from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

const COMMAND_TIMEOUT_MS = 1_000;
const MAX_RETRIES_PER_REQUEST = 1;

// rediss:// needs an explicit SNI: the Layerbase proxy drops the connection
// right after the handshake when the client does not send the server name.
export function tlsOptionsFor(url: string): { servername: string } | undefined {
  const { protocol, hostname } = new URL(url);
  return protocol === 'rediss:' ? { servername: hostname } : undefined;
}

// Fail fast: with the ioredis defaults a stopped Redis keeps every request
// waiting 30-45 s and a frozen one keeps it waiting forever.
export function createRedisClient(url: string): Redis {
  const logger = new Logger('Redis');
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: MAX_RETRIES_PER_REQUEST,
    commandTimeout: COMMAND_TIMEOUT_MS,
    tls: tlsOptionsFor(url),
  });
  client.on('error', (error) => logger.warn(error.message));
  return client;
}

// Pays the TCP+TLS+AUTH handshake at boot: charged to the first request it
// would exceed the command timeout (about 1 s against a remote Redis). A failed
// first attempt is not fatal: the gateway starts, answers 503 and ioredis keeps
// reconnecting, so /health stays up.
export async function connectRedisClient(url: string): Promise<Redis> {
  const client = createRedisClient(url);
  await client.connect().catch(() => undefined);
  return client;
}
