import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { TOKEN_BLACKLIST } from './../src/auth/token-blacklist.js';
import { TOKEN_VERIFIER } from './../src/auth/token-verifier.js';
import { createTestAuth } from './support/auth.js';
import {
  RATE_LIMIT_COUNTER,
  type RateLimitCounter,
} from './../src/rate-limit/redis-rate-limit-counter.js';
import { REDIS_CLIENT } from './../src/redis/redis-client.js';

const ALLOWED_ORIGIN = 'http://localhost:4200';
const EVIL_ORIGIN = 'http://evil.test';
const RATE_LIMIT = 60;

function inMemoryCounter(): RateLimitCounter {
  let count = 0;
  return { hit: async () => ({ count: ++count, retryAfterSeconds: 42 }) };
}

function unreachableCounter(): RateLimitCounter {
  return {
    hit: async () => {
      throw new Error('redis down');
    },
  };
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let auth: Awaited<ReturnType<typeof createTestAuth>>;
  let token: string;
  let counter: RateLimitCounter;

  beforeEach(async () => {
    process.env.CORS_ALLOWED_ORIGINS = ALLOWED_ORIGIN;
    auth = await createTestAuth();
    token = await auth.tokenFor();
    counter = inMemoryCounter();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CLIENT)
      .useValue({})
      .overrideProvider(RATE_LIMIT_COUNTER)
      .useValue({
        hit: (...args: Parameters<RateLimitCounter['hit']>) =>
          counter.hit(...args),
      })
      .overrideProvider(TOKEN_VERIFIER)
      .useValue(auth.verifier)
      .overrideProvider(TOKEN_BLACKLIST)
      .useValue(auth.blacklist)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.text).toBe('Hello World!');
  });

  it('rejects an untrusted origin with an RFC 9457 problem', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .set('Origin', EVIL_ORIGIN)
      .expect(403);

    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      status: 403,
      title: 'Forbidden',
      instance: '/',
    });
  });

  it('answers a whitelisted preflight with 204 and CORS headers', async () => {
    const response = await request(app.getHttpServer())
      .options('/')
      .set('Origin', ALLOWED_ORIGIN)
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(
      ALLOWED_ORIGIN,
    );
  });

  it('answers request 61 with 429 and Retry-After without reaching the controller', async () => {
    for (let i = 0; i < RATE_LIMIT; i++)
      await request(app.getHttpServer())
        .get('/')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(429);

    expect(response.headers['retry-after']).toBe('42');
    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      status: 429,
      title: 'Too Many Requests',
    });
  });

  it('/health (GET) is public and answers without a token', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body).toEqual({ status: 'up' });
  });

  it('keeps /health alive while the rate limiter fails closed with 503', async () => {
    counter = unreachableCounter();

    await request(app.getHttpServer()).get('/health').expect(200);
    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(503);

    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toMatchObject({
      status: 503,
      title: 'Service Unavailable',
    });
  });

  afterEach(async () => {
    await app.close();
  });
});
