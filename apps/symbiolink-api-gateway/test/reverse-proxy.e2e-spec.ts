import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { TOKEN_BLACKLIST } from './../src/auth/token-blacklist.js';
import { TOKEN_VERIFIER } from './../src/auth/token-verifier.js';
import { createTestAuth } from './support/auth.js';
import { RATE_LIMIT_COUNTER } from './../src/rate-limit/redis-rate-limit-counter.js';
import { REDIS_CLIENT } from './../src/redis/redis-client.js';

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

const MAX_BODY_FOR_TEST = 4096;

describe('ReverseProxyController (e2e)', () => {
  let app: INestApplication<App>;
  let auth: Awaited<ReturnType<typeof createTestAuth>>;
  let bearer: string;
  let identity: Awaited<ReturnType<typeof listen>>;
  let profile: Awaited<ReturnType<typeof listen>>;
  let template: Awaited<ReturnType<typeof listen>>;

  beforeEach(async () => {
    process.env.MAX_REQUEST_BODY_BYTES = String(MAX_BODY_FOR_TEST);
    auth = await createTestAuth();
    bearer = `Bearer ${await auth.tokenFor('ROLE_USER', 'acc-1')}`;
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
    template = await listen((_seen, reply) =>
      reply(200, 'application/json', '[{"id":"minimal"}]'),
    );
    process.env.MS_IDENTITY_URL = identity.url;
    process.env.MS_PROFILE_URL = profile.url;
    process.env.MS_TEMPLATE_URL = template.url;
    process.env.MS_PLAN_URL = 'http://127.0.0.1:1';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(REDIS_CLIENT)
      .useValue({})
      .overrideProvider(RATE_LIMIT_COUNTER)
      .useValue({ hit: async () => ({ count: 1, retryAfterSeconds: 1 }) })
      .overrideProvider(TOKEN_VERIFIER)
      .useValue(auth.verifier)
      .overrideProvider(TOKEN_BLACKLIST)
      .useValue(auth.blacklist)
      .compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterEach(async () => {
    delete process.env.MAX_REQUEST_BODY_BYTES;
    await app.close();
    identity.server.close();
    profile.server.close();
    template.server.close();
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

  it('rejects an oversized declared body at the edge with 413 and never contacts the service', async () => {
    // Límite pequeño por entorno: así el cliente termina de enviar antes de leer el 413 (determinista).
    const oversized = Buffer.alloc(MAX_BODY_FOR_TEST + 1024);

    const response = await request(app.getHttpServer())
      .post('/api/v1/media/upload')
      .set('Authorization', bearer)
      .set('Content-Type', 'application/octet-stream')
      .send(oversized)
      .expect(413);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toMatchObject({
      status: 413,
      code: 'ERR_PAYLOAD_TOO_LARGE_413',
    });
    // ms-media (puerto sin servidor en esta prueba) jamas se contacta: de lo contrario seria un 502.
  });

  it('still delivers the 413 when the client asks for Connection: close while it is still sending', async () => {
    const oversized = Buffer.alloc(MAX_BODY_FOR_TEST * 3);

    const response = await request(app.getHttpServer())
      .post('/api/v1/media/upload')
      .set('Authorization', bearer)
      .set('Connection', 'close')
      .set('Content-Type', 'application/octet-stream')
      .send(oversized)
      .expect(413);

    expect(response.body).toMatchObject({ code: 'ERR_PAYLOAD_TOO_LARGE_413' });
  });

  it('routes by prefix to the matching microservice', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/profiles/7')
      .set('Authorization', bearer)
      .expect(200);

    expect(response.body).toEqual({ service: 'profile' });
    expect(identity.state.last).toBeUndefined();
  });

  it('injects the verified X-Account-Id and X-User-Role, ignoring spoofed values', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/profiles/7')
      .set('Authorization', bearer)
      .set('X-Account-Id', 'attacker')
      .set('X-User-Role', 'ROLE_ADMIN')
      .expect(200);

    expect(profile.state.last?.headers['x-account-id']).toBe('acc-1');
    expect(profile.state.last?.headers['x-user-role']).toBe('ROLE_USER');
  });

  it('forwards public routes without a token and without identity headers', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'a@b.co' })
      .expect(201);

    expect(identity.state.last?.headers['x-account-id']).toBeUndefined();
  });

  it('answers 401 for an unknown route without token instead of revealing which routes exist', async () => {
    await request(app.getHttpServer()).get('/api/v1/unknown').expect(401);
  });

  it('answers 401 problem+json on a private route without token and never reaches the service', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/profiles/7')
      .expect(401);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(profile.state.last).toBeUndefined();
  });

  it('answers 401 for a revoked token', async () => {
    const token = await auth.tokenFor('ROLE_USER', 'acc-1', 'jti-revoked');
    auth.revoke('jti-revoked');

    await request(app.getHttpServer())
      .get('/api/v1/profiles/7')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(profile.state.last).toBeUndefined();
  });

  it('does not let a public prefix reach a private route through dot segments', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/public/profiles/%2e%2e/%2e%2e/profiles/7')
      .expect(401);

    expect(profile.state.last).toBeUndefined();
  });

  it('sets X-Client-Ip and drops spoofed internal headers', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', bearer)
      .set('X-Account-Id', 'attacker')
      .set('X-User-Role', 'ROLE_ADMIN')
      .set('X-Client-Ip', '6.6.6.6')
      .expect(201);

    const headers = identity.state.last?.headers ?? {};
    expect(headers['x-account-id']).not.toBe('attacker');
    expect(headers['x-user-role']).not.toBe('ROLE_ADMIN');
    expect(headers['x-client-ip']).not.toBe('6.6.6.6');
    expect(headers['x-client-ip']).toBeTruthy();
  });

  it('passes downstream problem+json errors through untouched', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/problem')
      .set('Authorization', bearer)
      .expect(409);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toEqual({ status: 409, title: 'Conflict' });
  });

  it('normalizes non-problem downstream errors to RFC 9457 without leaking the body', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/plain')
      .set('Authorization', bearer)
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
      .set('Authorization', bearer)
      .expect(502);

    expect(response.body).toMatchObject({ status: 502, title: 'Bad Gateway' });
  });

  it.each([
    '/api/v1/unknown',
    '/api/v2/auth/login',
    '//evil.test/api/v1/auth/login',
  ])('answers 404 problem+json for %s', async (path) => {
    const response = await request(app.getHttpServer())
      .get(path)
      .set('Authorization', bearer)
      .expect(404);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
  });

  it('rejects a valid token of a suspended account with 401 without calling upstream', async () => {
    auth.blockAccount('acc-1');

    const response = await request(app.getHttpServer())
      .get('/api/v1/profiles/me')
      .set('Authorization', bearer)
      .expect(401);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toMatchObject({
      status: 401,
      detail: 'Token revoked',
    });
    expect(profile.state.last).toBeUndefined();
  });

  it('rejects ROLE_USER on /api/v1/admin/** with 403 without calling upstream', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', bearer)
      .expect(403);

    expect(response.headers['content-type']).toContain(PROBLEM_JSON);
    expect(response.body).toMatchObject({
      status: 403,
      title: 'Forbidden',
    });
    expect(identity.state.last).toBeUndefined();
  });

  it('forwards ROLE_ADMIN on /api/v1/admin/** to upstream with identity headers', async () => {
    const adminBearer = `Bearer ${await auth.tokenFor('ROLE_ADMIN', 'admin-1')}`;

    await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', adminBearer)
      .expect(201);

    expect(identity.state.last?.url).toBe('/api/v1/admin/users');
    expect(identity.state.last?.headers['x-account-id']).toBe('admin-1');
    expect(identity.state.last?.headers['x-user-role']).toBe('ROLE_ADMIN');
  });

  it('allows anonymous GET /api/v1/templates/:code without forwarding identity headers', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/templates/minimal')
      .expect(200);

    expect(template.state.last?.url).toBe('/api/v1/templates/minimal');
    expect(template.state.last?.headers['x-account-id']).toBeUndefined();
  });

  it('rejects anonymous POST /api/v1/admin/templates with 401 before reaching template upstream', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/templates')
      .send({ id: 'evil' })
      .expect(401);

    expect(template.state.last).toBeUndefined();
  });

  it('rejects dot-segment traversal on public templates prefix with 401 before reaching template upstream', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/templates/%2e%2e/admin/templates')
      .expect(401);

    expect(template.state.last).toBeUndefined();
  });
});
