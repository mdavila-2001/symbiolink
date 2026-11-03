import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { RATE_LIMIT_COUNTER } from './../src/rate-limit/redis-rate-limit-counter.js';

interface Seen {
  method?: string;
  url?: string;
  headers: IncomingMessage['headers'];
  body: string;
}

const PROBLEM_JSON = 'application/problem+json';

function listen(
  handler: (
    seen: Seen,
    reply: (status: number, type: string, body: string) => void,
  ) => void,
) {
  const state: { last?: Seen } = {};
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const seen = {
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString(),
      };
      state.last = seen;
      handler(seen, (status, type, body) => {
        res.writeHead(status, { 'content-type': type });
        res.end(body);
      });
    });
  });
  return new Promise<{ server: Server; url: string; state: typeof state }>(
    (resolve) =>
      server.listen(0, '127.0.0.1', () =>
        resolve({
          server,
          state,
          url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        }),
      ),
  );
}

describe('ReverseProxyController (e2e)', () => {
  let app: INestApplication<App>;
  let identity: Awaited<ReturnType<typeof listen>>;
  let profile: Awaited<ReturnType<typeof listen>>;

  beforeEach(async () => {
    identity = await listen((seen, reply) => {
      if (seen.url?.includes('problem'))
        return reply(409, PROBLEM_JSON, '{"status":409,"title":"Conflict"}');
      if (seen.url?.includes('plain'))
        return reply(500, 'text/plain', 'stack trace here');
      reply(201, 'application/json', JSON.stringify({ ok: true }));
    });
    profile = await listen((_seen, reply) =>
      reply(200, 'application/json', '{"service":"profile"}'),
    );
    process.env.MS_IDENTITY_URL = identity.url;
    process.env.MS_PROFILE_URL = profile.url;
    process.env.MS_PLAN_URL = 'http://127.0.0.1:1';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RATE_LIMIT_COUNTER)
      .useValue({ hit: async () => ({ count: 1, retryAfterSeconds: 1 }) })
      .compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    identity.server.close();
    profile.server.close();
  });

  it('preserves method, path, query and body', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register?ref=abc')
      .send({ email: 'a@b.co' })
      .expect(201);

    expect(response.body).toEqual({ ok: true });
    expect(identity.state.last).toMatchObject({
      method: 'POST',
      url: '/api/v1/auth/register?ref=abc',
    });
    expect(JSON.parse(identity.state.last?.body ?? '')).toEqual({
      email: 'a@b.co',
    });
  });

  it('routes by prefix to the matching microservice', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/profiles/7')
      .expect(200);

    expect(response.body).toEqual({ service: 'profile' });
    expect(identity.state.last).toBeUndefined();
  });

  it('sets X-Client-Ip and drops spoofed internal headers', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('X-Account-Id', 'attacker')
      .set('X-User-Role', 'ROLE_ADMIN')
      .set('X-Client-Ip', '6.6.6.6')
      .expect(201);

    const headers = identity.state.last?.headers ?? {};
    expect(headers['x-account-id']).toBeUndefined();
    expect(headers['x-user-role']).toBeUndefined();
    expect(headers['x-client-ip']).not.toBe('6.6.6.6');
    expect(headers['x-client-ip']).toBeTruthy();
  });

  it('passes downstream problem+json errors through untouched', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/problem')
      .expect(409);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toEqual({ status: 409, title: 'Conflict' });
  });

  it('normalizes non-problem downstream errors to RFC 9457 without leaking the body', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/plain')
      .expect(500);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toMatchObject({
      status: 500,
      instance: '/api/v1/auth/plain',
    });
    expect(JSON.stringify(response.body)).not.toContain('stack trace');
  });

  it('answers 502 problem+json when the microservice is unreachable', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/plans/upgrade')
      .expect(502);

    expect(response.body).toMatchObject({ status: 502, title: 'Bad Gateway' });
  });

  it.each([
    '/api/v1/unknown',
    '/api/v2/auth/login',
    '//evil.test/api/v1/auth/login',
  ])('answers 404 problem+json for %s', async (path) => {
    const response = await request(app.getHttpServer()).get(path).expect(404);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
  });
});
